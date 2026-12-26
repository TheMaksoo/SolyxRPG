# Solyx RPG V005 — connected authored expedition

**Review-only. No live server, real character, database writes, economy, authoritative navigation, or deployment.** The current Solyx game remains unchanged. This draft builds on the approved V004 meadow and the existing proposed Dark Forest art. Both regions use the original Solyx logo, near-black HUD and ember accent, not a generic site dashboard.

## Run the standalone game

From the repository root:

```sh
cd docs/frontend-expedition
node build-v005.mjs
# Open SolyxRPG-Expedition-V005.html in a modern browser.
```

The self-contained file embeds the two original compressed GLBs, old concept atlas, actual terrain fallback images and logo. There are no CDN or live gameplay requests. Alternatively serve from a local repository dev server and open `docs/frontend-expedition/expedition-v005.html`. Native WebGL and gzip support provide playable 3D; if WebGL is unavailable but geometry/navigation validated, the real meadow/forest Blender image fallback retains the local turn/navigation fixture. Unvalidated geometry disables movement.

## What's playable now

- Whispering Meadows and Dark Forest are continuous **88 × 144** proposed geography; both meshes are rendered together. Shared terrain edge has exactly **73 matching vertices**; the same path and brook continue through the seam. The source `forest/build_forest.py` and original meadow art are unchanged.
- 379 route points: meadow main (101), existing bridge (67), connected forest road (145), ruined keep approach (12), and forest brook route (54). Actual mesh height sampling, bounded near-ground obstacle/water exclusion, every edge and inter-lane junction verified. The forest timber deck supports one explicit raised step (≤1.05 units only at this actual bridge); no free-roam production navmesh is claimed.
- A/D or directional buttons step along validated lanes; tap a projected lane point or select a waypoint. At the gate there is **no teleport**: the route continues through the geometry into the forest. Move back via Meadow gate. Forest destinations include the fire shrine approach, ruined keep approach, second timber crossing and northern trail. Camera follows, or drag/orbit, zoom, reset and see full map overview.
- Canonical Dark Forest level 15 gate is enforced on individual steps, route requests and fixture travel. The local review character starts Lv 14 with 380 fictional HP; 30 fixture XP from meadow fights unlocks Lv 15. This accelerated threshold and damage (48 normal, 80 heavy) are **not canonical game rules**. Encounter names, base HP/ATK/gold/XP and minimum levels come from the actual `MonsterSeeder.php` at the source base. The Forest Stalker is available at level 15; higher forest monsters remain gated. Attack and heavy strike approach an encounter on a validated path and resolve one turn, auto combat sequences turns, camp/shrine recover. All values are synthetic local fixture state.
- Actual 2-region world inspection, locked/concept views of remaining 9 canonical regions; inspecting does not travel or change the player's current zone. Mobile route and camera controls, large combat buttons, keyboard controls, reduced motion.

## Source assets

The new `dark-forest.glb.gz` is the lossless forest-only export reproduced with Blender 4.3.2 and `gzip -n -9`. Decompressed SHA-256: `ec9e3b586bdd8746703ac76da9eb2b4238053c67a5df1e305f4247213f6576c3`. The approved meadow decompresses to `ac6cb793cb7c31b635debca370ccaed6d3c127cf7bc354c929729ad9877086ae`; no modification. The original validator passed 73 coincident boundary vertices, 16 forest blend mesh batches, 21 GLB nodes (five waypoint empties), 22 material primitives. Together 52 transformed material primitives. `forest-fallback.jpg` is a compressed export of the actual Blender ruined keep close render, not generated illustration.

The renderer supports the sibling separately authored actor archive (`world-art/actors/*.glb.gz`, canonical enemy keys and `warrior`) if present. `node build-v005.mjs` automatically embeds those assets when the actor-only branch is integrated. Otherwise it uses the previous procedural actor meshes as provisional visible placeholders, including for forest enemies. For server adapter supply same-origin static `actorUrls` (map keyed by canonical enemy key + `warrior`). No network actor/model provider.

## Display-only Vue adapter

`ConnectedExpeditionWorld.vue` retains V004 `worldUrl`, `legacyUrl`, `fallbackUrl`, `zoneKey`, `combat`, `reduceMotion` and events `scene-ready`, `scene-fallback`, `label-positions`, `move-request`. New `forestUrl` points to `dark-forest.glb.gz`; optional `forestFallbackUrl`, `actorUrls` and numeric `level` (from authenticated server view; default 0 disables gate suggestions). `scene-ready` returns `routes,waypoints,basis,zoneKeys,gate,seamVertices`; `move-request` is `{lane,index,position,zoneKey,waypoint?}`. It suggests positions only and does not mutate any server API. The parent must independently authorize travel, movement, actual encounter and combat results. Existing V004 adapter and all server routes are untouched by this delta.

## QA

```sh
node test-v005.mjs
node build-v005.mjs
node test-v005-preview.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium python test-v005-browser.py
```

Actual Blender reproducibility check and pure transformed GLB geometry/lanes/route/gate/combat/mock GPU tests passed. The built standalone DOM harness exercises the exact compressed assets, locked gate, local level unlock, crossing, Forest Stalker turn, auto stop, shrine, ruins, second bridge, north and return, map inspect and fallback. Actual Chromium browser test is included for independent desktop + emulated 390px mobile with GPU readback, route interactions, no internet and actual screenshots. **Not run to completion in this child executor**: Chromium launch failed at OS `socket() Operation not permitted` before loading the page, despite approved isolated launch. Do not equate mocked GPU/DOM with actual browser acceptance. Parent/integration must run this independently. Physical mobile GPU, true authored actor union, backend integration and production deployment remain unverified here.
