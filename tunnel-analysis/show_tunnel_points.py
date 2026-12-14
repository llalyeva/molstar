"""Extract Mol* tunnel surface vertices and show them as a point cloud."""

import argparse
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path


def build_scene(points):
    markers = [
        {
            "kind": "primitive",
            "params": {"kind": "ellipsoid", "center": point, "radius": 0.075},
        }
        for point in points
    ]

    # Look along the shortest axis so the initial view shows the length of the path.
    axes = list(zip(*points))
    side = min(range(3), key=lambda axis: max(axes[axis]) - min(axes[axis]))
    focus = {
        "kind": "focus",
        "params": {
            "direction": [int(axis == side) for axis in range(3)],
            "up": [0, 0, 1] if side == 1 else [0, 1, 0],
        },
    }
    return {
        "metadata": {
            "title": "Tunnel surface points",
            "version": "1",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
        "root": {
            "kind": "root",
            "children": [{
                "kind": "primitives",
                "params": {"color": "#1459a6"},
                "children": [*markers, focus],
            }],
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    folder = Path(__file__).resolve().parent
    parser.add_argument("input", type=Path, nargs="?", default=folder / "tunnels.json", help="Saved tunnel profiles")
    parser.add_argument("output", type=Path, nargs="?", default=folder / "tunnel-points.mvsj", help="Output scene")
    args = parser.parse_args()
    coordinates_path = args.output.with_suffix(".json")
    if len({path.resolve() for path in (args.input, args.output, coordinates_path)}) != 3:
        parser.error("The input, scene, and coordinate array must use different paths.")

    try:
        result = subprocess.run(
            ["node", str(folder / "read_tunnel_surface.mjs"), str(args.input)],
            check=True,
            stdout=subprocess.PIPE,
            text=True,
        )
        points = json.loads(result.stdout)
        if not points:
            raise ValueError("The input produced no surface vertices.")
        coordinates_path.write_text(json.dumps(points, allow_nan=False) + "\n", encoding="utf-8")
        args.output.write_text(json.dumps(build_scene(points), allow_nan=False) + "\n", encoding="utf-8")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Could not export the tunnel surface: {error}\n")
    print(f"Saved {len(points)} surface points to {coordinates_path} and {args.output}")


if __name__ == "__main__":
    main()
