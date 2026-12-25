# Solyx RPG · Expedition V003
**Scene-first direction, replacing the V002 dashboard presentation.** Existing V001/V002 atlas samples remain review archives; V003 is the current proposed game frontend.
## Original Solyx visual identity
Preserved original repo tokens from resources/scss/_variables.scss at main 9083bbb: black #0b0b0c, card #151517, input #0e0e10, ember accent #e8482f, hover #ff6a4d, success #4ade80, info #5cc7f5, warning #eab308, Oxanium display with existing system fallbacks. Uses the existing red dragon at public/images/solyx-logo.png; the offline build embeds the very same logo bytes. No new pseudo-brand.
## Run the game
From repository root:
- cd docs/frontend-expedition
- node build-v003.mjs
- Open generated SolyxRPG-Expedition-V003.html in a modern browser. It embeds all region GLB bytes, original logo and scripts, with no CDN or server calls.
- Alternatively serve the **repository root** locally and open /docs/frontend-expedition/expedition-v003.html; this requests only the colocated local GLB asset and existing logo.
- Full-stage live WebGL 1.0 renderer, orthographic isometric camera, indexed 3D terrain and actors. If WebGL is unavailable, the visual falls back to lightweight 2D SVG with explicit status; turn fixture still operates.
## Gameplay and world
- A/D or ◀/▶ walks a bounded traversable meadow trail; the 3D bridge crosses the central river. The surrounding connected landscape is procedural environment, not a floating thumbnail, and is scenery beyond the prototype trail.
- One Attack or Heavy Strike command deliberately approaches the target if necessary, then resolves one turn. Auto mode serially advances turns until paused or defeated. Camp restores demo health. Rewards, HP, and encounter cycle are local fixtures only.
- Keys 1/2/3/4: attack, heavy strike, auto, rest. Q/E or rotate buttons: orbit. +/-: zoom. 0: reset. Drag canvas to rotate; M: world map. Escape closes map. Buttons remain keyboard operable and mobile friendly; respect reduced motion.
- The proposed transition from Whispering Meadows to Dark Forest at the trail gate displays the actual existing level 15 requirement. This is an **illustrative connection contract**, not implemented multi-zone gameplay; demo character Lv6 cannot traverse the locked gate. All 11 canonical existing regions can be inspected, not played. No canonical map coordinates, collision system, network multiplayer or persistent world are claimed.
## Integrate with existing Vue/Laravel project
Three.js is not in package.json at the reviewed commit; the renderer uses native WebGL, with no dependency install. Copy ExpeditionScene.vue, scene-core.mjs, scene-renderer.mjs, world-art.mjs and the GLB to an appropriate frontend location, serving the asset via existing Vite/static asset policy. Pass modelUrl, selected zoneKey, combat object (show, enemyId, playerHp, enemyHp, heroPosition, enemyPosition), and reduceMotion. Use label-positions to position DOM HUD, walk to route movement commands through actual game logic, and exposed animate('strike'|'counter') after authoritative battle events. Existing backend must remain the authority for turn outcomes, rewards, travel, and permissions. The standalone controller and zones fixture are not production battle logic.
## Verification
- node test.mjs && node test-preview.mjs && node test-glb.mjs
- node test-v003.mjs
- node build-v003.mjs && node test-v003-preview.mjs
- Optional offline mesh visual check: node render-game-preview.mjs && python render-game-preview.py (NumPy/Pillow; not runtime dependencies, not a browser screenshot).
Tests passed for region/model parsing, malformed GLB rejection, camera and projection math, mobile framing logic, indexed actor/bridge/surround geometry, bounded trail, gate, turn rules, simulated GPU draw/resource lifecycle, and standalone simulated DOM fallback, walking approach, manual turn, auto start/stop, recovery and locked map inspection. Real WebGL/GPU browser, mobile device and authenticated Laravel integration still need verification. No production routes, economy, data or deployment changes.
