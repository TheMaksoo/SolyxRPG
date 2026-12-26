# Authenticated 3D Expedition review

This is a **presentation-only** integration of the existing approved V004 scene into
the normal Vue game. It does not expose a parallel economy, duplicate combat
service, private player data, hidden map, or preview-specific combat API.

- The existing `BattlePage.vue` remains sole owner of encounters, skills, items,
  targeting, flee, server returns, rewards, and auto-battle. `/expedition` uses that
  same page instance, with one optional scene panel and explicit primary/flee
  controls calling the original action handlers. Existing endpoints and server
  gates remain in place. No timer or waypoint triggers a gameplay POST.
- `GET /api/expedition/access` is authenticated, banned-account restricted, and
  returns a single flag boolean. A missing flag and both switches off deny preview
  access even to owner/GM. A selected character is required. The route guard
  rechecks the server on entry and falls back to classic Battle on any denial or
  gate failure. GM Features exposes `expedition_view`, seeded **off** with
  `firstOrCreate` to preserve an existing operator choice.
- Scene and three terrain resources are lazy imports from the versioned art, not
  duplicated assets. Region/monster labels and HP derive from real existing
  response fields, with the full authoritative roster/result below. Actors are
  **representative meshes** and positions are presentation-only. Clicking or
  dragging terrain requests no server movement, attack or travel; movement points
  must be from the renderer's authored lanes. Classic World Map retains its
  existing level 14 UI gate and individual server zone requirements; no new
  scene-based travel route. Current meadow assets support V004; the connected
  forest sibling is deliberately separate until exact combined acceptance.
- Standard game navigation and paid auto-training pathways are unchanged. No
  additional automated progression is introduced. Use the existing classic
  controls if WebGL or terrain fails.

## Test/review commands

Run in a dedicated local clone, never against a production database:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
APP_KEY="base64:$(openssl rand -base64 32)" php vendor/bin/phpunit
node tests/frontend/expedition-scene-state.mjs
# For the synthetic fixture build only; no live Pusher key or connection.
VITE_PUSHER_APP_KEY=synthetic-fixture VITE_PUSHER_APP_CLUSTER=mt1 npm run build
SOLYX_CHROMIUM=/path/to/chromium python3 tests/frontend/expedition-browser.py
```

The existing repository tracks public/build artifacts; this source PR does not
replace those generated deploy files. Build fresh from locked npm dependencies in
the review clone. The browser test exercises the built Vue entrypoint using
in-memory HTTP fixtures, blocks all external traffic (including pre-existing
Pusher/CDN dependencies) and must fully pass on an allowed local Chromium runner.
Actual Laravel test suite covers the new access gate; no real user, deployment,
production database or payment calls. The current repository's existing MySQL
migration `2026_07_20_000002_add_fled_status_to_battles` uses `ALTER TABLE MODIFY`,
which fails on SQLite; complete authenticated game integration and server
combat/reward acceptance therefore require an isolated MySQL-compatible DB.
