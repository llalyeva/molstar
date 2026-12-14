import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

async function loadTunnelRenderer() {
    // Resolve the checkout's TypeScript directly, even before a library build.
    const result = await build({
        stdin: {
            contents: "export { createTunnelShape } from '@molstar/sb-ncbr-extension/tunnels/algorithm';",
            resolveDir: fileURLToPath(new URL('../extensions/sb-ncbr/', import.meta.url)),
        },
        conditions: ['molstar-src'],
        bundle: true,
        platform: 'node',
        format: 'esm',
        write: false,
    });
    const source = Buffer.from(result.outputFiles[0].contents).toString('base64');
    return import(`data:text/javascript;base64,${source}`);
}

async function readSurfacePoints(path) {
    const { tunnels } = JSON.parse(await readFile(path, 'utf8'));
    const { createTunnelShape } = await loadTunnelRenderer();
    const points = [];

    for (const { id, points: samples } of tunnels) {
        if (samples.length === 0) continue;
        const data = samples.map(({ x, y, z, radius }) => {
            if (![x, y, z, radius].every(Number.isFinite) || radius < 0) {
                throw new Error(`Tunnel ${id} has an invalid coordinate or radius.`);
            }
            // The saved input contains only coordinates and radius. Only those drive the mesh geometry.
            return { X: x, Y: y, Z: z, Radius: radius, FreeRadius: radius, Charge: 0, Distance: 0, T: 0 };
        });
        const { geometry } = await createTunnelShape({
            tunnel: { data, props: { id } },
            color: 0x1459a6,
            resolution: 2,
            sampleRate: 1,
        });

        const vertices = geometry.vertexBuffer.ref.value;
        for (let offset = 0; offset < geometry.vertexCount * 3; offset += 3) {
            points.push([vertices[offset], vertices[offset + 1], vertices[offset + 2]]);
        }
    }
    return points;
}

try {
    process.stdout.write(JSON.stringify(await readSurfacePoints(process.argv[2])) + '\n');
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
