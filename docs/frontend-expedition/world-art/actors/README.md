# Solyx actor workshop · first two regions

Original low-poly **3D geometry** for a Warrior-shaped expedition avatar and
the enabled early-game enemies from the existing game's seed data. This is
proposed art direction; it does not change any class, equipment, monster,
battle state, spawn, level gate or economy.

The **canonical keys** resolve to the existing rows in `MonsterSeeder.php` and
the `warrior` base class in `ClassSeeder.php` at commit
`b60382383cb9a6c9d061c05ff870b051022b2294`. Art is an interpretation based on
existing names/roles, not an asserted canonical costume or monster model.

- Tutorial: Startled Hare, Slime.
- Whispering Meadows: Meadow Rat, Brook Sprite, Wild Boar, Bandit Scout,
  Giant Spider.
- Dark Forest: Forest Stalker, Shadow Wolf, Dark Spirit, Rogue Knight.
- Hero: Warrior. The V004 renderer's existing fixture alias `warden` may use
  this presentation asset without changing the player's actual class.

The disabled Field Mouse and later regions are deliberately not included.
Tutorial/region eligibility remains whatever the server says; these files
must not be treated as a new encounter roster.

## Source and runtime contract

`build_actors.py` is the editable, deterministic procedural mesh source
(Python 3 standard library only). Each `<key>.glb.gz` is a compact, independent
embedded GLB 2.0. All model materials are flat authored PBR base colors, no
textures, external files, skins, or external dependencies. Rigid named pivots
such as `head`, `arm_left`, `weapon` and `tail` allow future part animation.
The existing loader flattens the nodes into static geometry; no animation
clips, bones or rigging are supplied or claimed.

Coordinates are right-handed glTF Y-up, +Z forwards, root origin on ground.
All faces are triangles; each primitive fits a 16-bit index buffer. GLB
transport is gzip to match the Meadow package. Decompress then use the
existing `parseBlenderWorldGLB`; cache GPU parts by canonical key, fall back
to the existing procedural actor if an asset is unavailable. The root
position and yaw can be controlled independently by the scene renderer;
geometry and pose are presentation only. The compressed assets total about
124 kB; the manifest records exact per-file SHA-256, vertex-derived bounds,
triangle count, primitive count and pivot names.

## Reproduce, check, and inspect

From repository root:

```sh
python3 docs/frontend-expedition/world-art/actors/build_actors.py
node docs/frontend-expedition/world-art/actors/validate_actors.mjs
blender -b --python docs/frontend-expedition/world-art/actors/render_actors.py -- --output /tmp/solyx-actor-renders
```

The validator uses the actual existing restricted game GLB loader, checks
compressed and decompressed hashes, bounds, grounding, topology budgets,
embedded buffers, canonical keys and enabled/min-level/region/tier flags
from the actual seeders. It does **not** make game calls or read player data.

`render_actors.py` imports the exact GLBs into Blender and uses a studio-only
floor, camera and three lights to render each model. Add `--blend` if you
want editable Blender documents for each imported scene. Render staging
is not part of the asset meshes. You can also decompress an individual GLB
and import it in Blender (File → Import → glTF 2.0). Mesh objects and named
rigid parts remain editable. The Python source remains authoritative for
regenerating all asset files.

No production integration, live battle, mechanics changes or deployment is
included in this asset-only review branch.
