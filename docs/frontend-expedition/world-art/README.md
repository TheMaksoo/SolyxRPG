# Whispering Meadows — original game environment art V001

Original procedural low-poly Blender scene for SolyxRPG. The canonical region name and level are retained; geography is a proposed art-direction concept, not a canonical live map or replacement of V003. The editable source and optimized GLB are generated together.

## Build

From this directory, using Blender 4.3.2:

```sh
blender -b --factory-startup -t 4 --python build_world.py
blender -b whispering-meadows.blend -t 4 --python render_world.py
```

The first command produces an editable `.blend`, a compact GLB (23 mesh batches / 27 nodes), and `manifest.json`; the second produces two orthographic renders. No downloaded meshes, textures, private data, or credentials. Do not commit generated intermediate files by default.

## Integration contract for frontend and backend

- Import GLB with glTF 2.0 world transforms and materials; Blender Z-up to glTF Y-up: (x,y,z) → (x,z,-y). Treat the map as a single contiguous scene with 88×72 units; four named waypoints are exported as empty nodes.
- Build a terrain collision/navmesh that excludes brook, structures and foliage; verify bridge deck walkability and constrain click-to-move. Keep canonical server zone IDs, turn and encounter logic separate from the scene. The forest gate proposes a connection; server unlock policy controls it, never infer an unlock from art.
- Preserve original #e8482f ember and black/gray Solyx HUD; immersive scenery, restrained interface, no fake dashboard statistics. Camera pitch/zoom should keep actor visibility; reduced-motion and low-GPU alternatives remain available.
- Validate actual GPU runtime, mobiles, actor scale, visibility, navigation, and server-authoritative combat before integration. No production changes in this review branch.
