# Expedition frontend V002 — Visual and 3D refinement
This pass retains the 11 canonical region keys and existing standalone and Vue contract. It upgrades HUD typography, card/interaction hierarchy, contrast, spacing, mobile grouping, keyboard focus, and the composition of the isometric scene. Palette: obsidian / muted brass with green/red health state. No external fonts/assets are loaded.
## Actual 3D assets
The shared terrain generator can now emit exposed terrain faces and closed prop cube/pyramid geometry when requested. The SVG presentation remains deterministic. Run node export-terrain-glb.mjs to recreate solyx-regions.glb, containing 11 independently named glTF 2.0 scenes with indexed geometry and vertex colours; Three.js GLTFLoader can choose a scene by its canonical display name or scene.extras.zoneKey. These are **illustrative procedural concept meshes**, not approved gameplay map coordinates, collision meshes, or live worlds. The standalone preview continues using lightweight SVG (not WebGL). The GLB is a reusable 3D-ready source for the next integration.
## Verification
- node build-preview.mjs
- node test.mjs
- node test-preview.mjs
- node export-terrain-glb.mjs && node test-glb.mjs
All use built-in Node modules. Full Laravel build, browser visual and true device tests remain outstanding. No server calls or gameplay economy changes. No private data.
