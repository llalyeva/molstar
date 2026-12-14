/**
 * Copyright (c) 2024 mol* contributors, licensed under MIT, See LICENSE file for more info.
 *
 * @author Dušan Veľký <dvelky@mail.muni.cz>
 */

import { PluginStateObject } from '@molstar/plugin/state/objects';
import { ShapeRepresentation3D } from '@molstar/plugin/state/transforms/shape/representation';
import { type StateBuilder, StateObject, StateTransformer } from '@molstar/core/state';
import { fillSerial } from '@molstar/core/util/array';
import { TunnelStateObject, type Tunnel, TunnelShapeParams, TunnelsStateObject } from './data-model.js';
import { Color } from '@molstar/core/util/color';
import { ParamDefinition as PD } from '@molstar/core/util/param-definition';
import { Mesh } from '@molstar/graphics/geo/geometry/mesh/mesh';
import { Points } from '@molstar/graphics/geo/geometry/points/points';
import * as ShapeUtils from '@molstar/graphics/geo/shape/shape';
import { Shape } from '@molstar/model/model/shape';
import { Task } from '@molstar/core/task';
import { createTunnelShape, createSpheresShape } from './algorithm.js';
import { TunnelPointSource } from './point-distance.js';

const Transform = StateTransformer.builderFactory('sb-ncbr-tunnels');

export const TunnelsFromRawData = Transform({
  name: 'sb-ncbr-tunnels-from-data',
  display: { name: 'Tunnels' },
  from: PluginStateObject.Root,
  to: TunnelsStateObject,
  params: {
    data: PD.Value<Tunnel[]>([]),
  },
})({
  apply({ params }) {
    return new TunnelsStateObject({ tunnels: params.data });
  },
});

export const SelectTunnel = Transform({
  name: 'sb-ncbr-tunnel-from-tunnels',
  display: { name: 'Tunnel Selection' },
  from: TunnelsStateObject,
  to: TunnelStateObject,
  params: (a) => {
    return {
      index: PD.Numeric(0, { min: 0, max: a!.data.tunnels.length - 1, step: 1 }),
    };
  },
})({
  apply({ a, params }) {
    return new TunnelStateObject({ tunnel: a.data.tunnels[params.index] });
  },
});

export const TunnelFromRawData = Transform({
  name: 'sb-ncbr-tunnel-from-data',
  display: { name: 'Tunnel Entry' },
  from: PluginStateObject.Root,
  to: TunnelStateObject,
  params: {
    data: PD.Value<Tunnel>(undefined as any, { isHidden: true }),
  },
})({
  apply({ params }) {
    return new TunnelStateObject({ tunnel: params.data });
  },
});

export const TunnelShapeProvider = Transform({
  name: 'sb-ncbr-tunnel-shape-provider',
  display: { name: 'Tunnel' },
  from: TunnelStateObject,
  to: PluginStateObject.Shape.Provider,
  params: (a) => {
    return TunnelShapeParams;
  },
})({
  apply({ a, params }) {
    return Task.create('Tunnel Shape Representation', async (ctx) => {
      return new PluginStateObject.Shape.Provider(
        {
          label: 'Surface',
          data: { params, data: a.data },
          params: Mesh.Params,
          geometryUtils: Mesh.Utils,
          getShape: (_, data, __, mesh) => {
            if (data.params.visual.name === 'mesh' && !data.params.showRadii) {
              return createTunnelShape({
                tunnel: data.data.tunnel,
                color: data.params.colorTheme,
                resolution: data.params.visual.params.resolution,
                sampleRate: data.params.samplingRate,
                prev: mesh,
              });
            }
            return createSpheresShape({
              tunnel: data.data.tunnel,
              color: data.params.colorTheme,
              resolution: data.params.visual.params.resolution,
              sampleRate: data.params.samplingRate,
              showRadii: data.params.showRadii,
              prev: mesh,
            });
          },
        },
        {
          label: a.data.tunnel.props.label ?? 'Tunnel',
          description:
            (a.data.tunnel.props.description ?? (a.data.tunnel.props.type && a.data.tunnel.props.id))
              ? `${a.data.tunnel.props.type} ${a.data.tunnel.props.id}`
              : '',
        },
      );
    });
  },
});

function getTunnelMesh(surface?: StateObject) {
  if (!PluginStateObject.Shape.Representation3D.is(surface)) return;

  const [loci] = surface.data.repr.getAllLoci();
  if (Shape.isLoci(loci) && loci.shape.geometry.kind === 'mesh') return loci.shape.geometry as Mesh;
}

const TunnelSurfacePoints = Transform({
  name: 'sb-ncbr-tunnel-surface-points',
  display: { name: 'Tunnel Surface Points' },
  from: TunnelStateObject,
  to: PluginStateObject.Shape.Provider,
  params: { surfaceRef: PD.Text('', { isHidden: true }) },
})({
  apply({ params, dependencies }) {
    const mesh = getTunnelMesh(dependencies?.[params.surfaceRef]);
    if (!mesh) return StateObject.Null;

    const { vertexBuffer, vertexCount } = mesh;
    const points = Points.create(
      vertexBuffer.ref.value.slice(0, 3 * vertexCount),
      fillSerial(new Float32Array(vertexCount)),
      vertexCount,
    );
    const label = 'Tunnel Surface Points';
    const shape = ShapeUtils.create(
      label,
      TunnelPointSource,
      points,
      () => Color(0x1459a6),
      () => 1,
      (id) => `Tunnel Surface Point ${id + 1} | Shift-click to measure`,
    );
    return new PluginStateObject.Shape.Provider(
      {
        label,
        data: shape,
        params: Points.Params,
        geometryUtils: Points.Utils,
        getShape: (_, data) => data,
      },
      { label },
    );
  },
});

export function addTunnelRepresentations(tunnel: StateBuilder.To<TunnelStateObject>) {
  const surface = tunnel.apply(TunnelShapeProvider).apply(ShapeRepresentation3D);
  const params = { surfaceRef: surface.ref };
  const options = { dependsOn: [surface.ref], state: { isGhost: true } };
  tunnel
    .apply(TunnelSurfacePoints, params, options)
    .apply(ShapeRepresentation3D, { pointStyle: 'circle' }, { state: { isHidden: true } });
}
