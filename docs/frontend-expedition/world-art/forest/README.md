# Dark Forest — shared-world extension V002

User approved the Whispering Meadows art direction. This second, original Blender region joins that mesh at y=36 (Blender Z-up) with exactly 73 coincident boundary vertices. The same mathematical brook and trail continue across the boundary. This is proposed game geography, not a live/canonical zone map. No game code, gameplay database, or combat mechanics changed by this art source.

## Reproduce with Blender 4.3.2

From `docs/frontend-expedition/world-art/`:

```sh
blender -b --factory-startup -t 4 --python build_world.py
blender -b whispering-meadows.blend -t 4 --python forest/build_forest.py
blender -b forest/solyx-connected-world.blend -t 4 --python forest/render_forest.py
blender -b forest/solyx-connected-world.blend --python-exit-code 1 --python forest/validate.py
```

The first builds approved Meadow source. The second produces a combined editable `.blend`, an optimized forest-only `.glb` and JSON waypoint manifest. The render script produces two offline PNG renders of actual geometry. Use glTF world transforms and materials; no textures or external assets. The validator checks identical seam vertices and the GLB container/waypoint count. 847 additional editable objects, 16 mesh batches, 21 GLB nodes (16 geometry nodes, 5 proposed waypoints). Total contiguous world footprint 88 × 144 units, X [-44,44], Y [-36,108].

The meadow-to-forest exit requires server-authoritative zone policy and frontend collision/navmesh integration, not just art proximity. Preserve exact original Solyx gameplay and IDs. Forest navigation, branch route to ruined keep, fire shrine and crossing are proposed and not yet playable. The user's current priority is Life OS, so pause further RPG expansion after the current art/frontend milestone.
