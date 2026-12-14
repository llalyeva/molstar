/**
 * Copyright (c) 2026 mol* contributors, licensed under MIT, See LICENSE file for more info.
 */

import { Sphere3D } from '@molstar/core/math/geometry';
import { Vec3 } from '@molstar/core/math/linear-algebra';
import { StateTransformer } from '@molstar/core/state';
import { Task } from '@molstar/core/task';
import { arraySetAdd } from '@molstar/core/util/array';
import { Color } from '@molstar/core/util/color';
import { ButtonsType } from '@molstar/core/util/input/input-observer';
import { ParamDefinition as PD } from '@molstar/core/util/param-definition';
import type { Representation } from '@molstar/graphics/repr/representation';
import { type DistanceData, DistanceParams, DistanceRepresentation } from '@molstar/graphics/repr/shape/loci/distance';
import { DataLoci, Loci } from '@molstar/model/model/loci';
import { Shape, ShapeGroup } from '@molstar/model/model/shape';
import type { PluginContext } from '@molstar/plugin/context';
import { PluginStateObject as SO } from '@molstar/plugin/state/objects';

export const TunnelPointSource = 'sb-ncbr-tunnel-point';

function pointLoci(point: Vec3) {
  return DataLoci(
    TunnelPointSource,
    point,
    [0],
    (sphere) => Sphere3D.set(sphere, point, 0),
    () => 'Tunnel point',
  );
}

const TunnelPointDistance = StateTransformer.builderFactory('sb-ncbr-tunnels')({
  name: 'sb-ncbr-tunnel-point-distance',
  display: { name: 'Tunnel Point Distance' },
  from: SO.Root,
  to: SO.Shape.Representation3D,
  params: {
    reference: PD.Vec3(Vec3.zero(), undefined, { isHidden: true }),
    target: PD.Vec3(Vec3.zero(), undefined, { isHidden: true }),
  },
})({
  apply({ params }, plugin: PluginContext) {
    return Task.create('Tunnel Point Distance', async (ctx) => {
      const { reference, target } = params;
      const data: DistanceData = { pairs: [{ loci: [pointLoci(reference), pointLoci(target)] }] };
      const repr = DistanceRepresentation(
        { graphics: plugin.canvas3d?.graphics, ...plugin.representation.structure.themes },
        () => DistanceParams,
      );
      await repr
        .createOrUpdate(
          {
            ...PD.getDefaultValues(DistanceParams),
            linesColor: Color(0x9b2365),
            linesSize: 2,
            lineSizeAttenuation: false,
            textSize: 1.8,
          },
          data,
        )
        .runInContext(ctx);
      repr.setState({ pickable: false });
      return new SO.Shape.Representation3D(
        { repr, sourceData: data },
        { label: `Tunnel Distance ${Vec3.distance(reference, target).toFixed(2)} Å` },
      );
    });
  },
});

function getTunnelPoint(plugin: PluginContext, current: Representation.Loci) {
  const { loci, repr } = current;
  if (!repr || !ShapeGroup.isLoci(loci) || loci.shape.sourceData !== TunnelPointSource || ShapeGroup.size(loci) !== 1) {
    return;
  }
  const position = Loci.getCenter(loci);
  if (!position) return;
  for (const [ref, cell] of plugin.state.data.cells) {
    if (SO.Shape.Representation3D.is(cell.obj) && cell.obj.data.repr === repr) {
      return { ref, position, current, shape: loci.shape };
    }
  }
}

export function registerTunnelPointMeasurement(plugin: PluginContext) {
  let reference: ReturnType<typeof getTunnelPoint>;
  const selection = plugin.managers.interactivity.lociSelects;
  function clearReference() {
    if (reference) selection.deselect(reference.current, false);
    reference = undefined;
  }

  const subscription = plugin.behaviors.interaction.click.subscribe(({ current, button, modifiers }) => {
    if (button !== ButtonsType.Flag.Primary || !modifiers.shift || modifiers.alt || modifiers.control || modifiers.meta)
      return;
    const point = getTunnelPoint(plugin, current);
    const start = reference;
    clearReference();
    if (!point) return;

    const startObject = start && plugin.state.data.cells.get(start.ref)?.obj;
    const activeShape = SO.Shape.Representation3D.is(startObject) && startObject.data.repr.getAllLoci()[0];
    if (!start || !Shape.isLoci(activeShape) || activeShape.shape !== start.shape) {
      reference = point;
      selection.select(point.current, false);
      plugin.log.info('Reference point selected. Shift-click a second point to measure distance.');
      return;
    }

    const dependsOn = [start.ref];
    arraySetAdd(dependsOn, point.ref);
    const update = plugin.build();
    update.toRoot().apply(TunnelPointDistance, { reference: start.position, target: point.position }, { dependsOn });
    void update.commit().catch((error) => plugin.log.error(`Could not measure tunnel distance. ${error}`));
  });
  return () => {
    subscription.unsubscribe();
    clearReference();
  };
}
