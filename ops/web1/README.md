# web1 game release stages

Install only after review. No PC, inbound management port, Actions runner,
registry push or second polling loop. The shared web1 controller owns outbound
read-only fetch, repo identity (TheMaksoo/SolyxRPG), protected approval,
replay prevention, release-wide exclusive lock, deadlines and audit. Install a
fixed mapping to this adapter. Never run a hook, command, path, branch name or
Dockerfile supplied by a manifest. Never use a PR checkout as the controller.
A separate trusted policy step must bind the exact approved commit locally.
Treat Docker access as privileged. Limit the build host's egress to reviewed
package/image sources and keep runtime credentials outside the build.
This repo adds no controller, DB writer, ingress switch or live approval.

## One-time setup

* On Linux use Python 3.11+, Git, local Docker Engine with BuildKit and Compose
  supporting raw env files. Install reviewed stage.py, Dockerfile and compose.yaml
  root-owned under /opt/solyx-rpg. Use a dedicated service identity, clean HOME,
  no caller-controlled environment, no Docker socket in containers. Make
  /var/lib/solyx-rpg private and writable by this identity, /etc/solyx-rpg
  read-only to it. Only trusted administrators may provision config and attestations.
  Keep a separate clean local Git mirror without custom filters, replace refs,
  archive overrides or untrusted config. Run from its root.
* Provision dedicated external networks solyx-rpg-ingress (only TLS proxy
  and web), solyx-rpg-backend (private data services and controlled egress)
  and the verified existing uploads volume solyx-rpg-uploads for storage/app.
  Confirm existing filesystem layout, permissions for www-data, external storage
  and any required public asset mapping before enabling traffic. Never initialize
  an empty substitute. No DB container, seed, key generation or schema command.
  Apache assumes HTTPS because the sole ingress must terminate TLS, reject
  other hosts, strip spoofed forwarding headers and enforce client abuse
  limits. Check client IP behavior behind the proxy before opening login.
* In /etc/solyx-rpg/release.json set approved_sha (40 lowercase hex), player_source
  (operator inventory ID), DB_HOST, DB_DATABASE and the public PUSHER_APP_KEY,
  PUSHER_APP_CLUSTER and TURNSTILE_SITE_KEY. Set PHP, NODE and COMPOSER to
  php@sha256:…, node@sha256:…, composer@sha256:… respectively with full 64-hex
  reviewed digests for PHP 8.4 Apache Debian, Node 22 Debian and Composer 2
  with /usr/bin/composer. Pin for the server architecture. Review both lockfiles
  and integrity of the dependency sources. Builds still fetch distro packages
  and dependencies, so retain the resulting image ID and encrypted image export
  for recovery. Never assume a rebuild is identical.
* Provision runtime.env separately as raw LF KEY=value lines with no quoting,
  interpolation or duplicate keys. Review **all** entries. See runtime() for
  required settings. Preserve the existing APP_KEY, session cookie name, data,
  mail and payment configuration. Use restricted DB credentials. Confirm the
  actual DB server identity, port, schema and player counts independently.
  Set LOG_CHANNEL=stderr. Use https://solyx.gg, SANCTUM_STATEFUL_DOMAINS=solyx.gg,
  SESSION_PATH=/, secure HttpOnly lax session, omit SESSION_DOMAIN for host-only
  cookies. This requires owner confirmation of the apex domain before use.
  Do not copy the play subdomain example. Register and test exactly
  https://solyx.gg/api/auth/google/callback and
  https://solyx.gg/api/auth/discord/callback with the respective providers.
  Keep SOLYX_RPG_HEALTH_ENABLED=false, no token or peers. Deny public collector
  ingress even if a separate scoped private activation is later approved.

## Fixed stage interface

Run python3 test_stage.py from this directory for synthetic checks. For an
approved SHA in the trusted mirror, pass each stage as separate argv, abort
on any nonzero exit. Plan is a source-only dry run. Build archives committed
inputs, rebuilds vendor and Vite assets, and requires a disconnected /up
smoke test. Retain the local image. Repeated builds for a recorded SHA stop
for operator reconciliation. Verify checks local evidence and image label.
Only build and verify emit the full local image ID on successful stdout.

    python3 -I /opt/solyx-rpg/stage.py plan "$SHA"
    python3 -I /opt/solyx-rpg/stage.py build "$SHA"

Run independent game CI against the same SHA including MySQL upgrade fixtures,
PHP tests and frontend checks in docs/EXPEDITION_APP_REVIEW.md. Check manifest,
lazy terrain and actor loads, Turnstile and Pusher configuration. No real player
data or credentials in CI. A fresh schema pass cannot prove upgrade safety.

## Recovery gate

Before a maintenance window preserve prior image, runtime, proxy config,
uploads, DB logs and PITR coordinates. Freeze ingress and all writers including
old workers, schedulers and webhook consumers. Drain safely. Keep this freeze
and the controller lock through cutover. Use the existing verified backup
service for a consistent encrypted snapshot of the actual player database
and corresponding storage. Verify a separate off-host copy. Never import,
delete or sync the Windows RPG database. A personal save transfer needs its
own owner-reviewed export, account mapping and conflict review.

Have a different operator decrypt and restore the exact artifact into a new
isolated scratch instance matching production engine/version, SQL modes and
collation. No route to production, internet, jobs, DB events, scheduler,
mail, webhooks, payment, collector or Pusher. Use scratch credentials and
disabled integrations. Compare schema and migration ledger, player/character
counts, balances, inventory and representative save relationships. Rehearse
each actual pending migration and old-image compatibility on this copy.
Review DDL locks, backfills and old/new queue payloads. Stop on any drift,
missing source, failed check or incompatible change without a reviewed
forward recovery plan. Any production migration needs separate authorization.

Install players.enc (regular encrypted snapshot) and the following two JSON
objects in /etc/solyx-rpg. Both require source equal to player_source, sha,
image (full local ID), sha256 (lowercase encrypted file hash) and distinct
operator identities. Use Unix seconds within the same one-hour freeze.

* backup.json requires frozen_at and completed_at, plus true booleans
  writers_stopped, existing_players and off_host_verified.
* restore.json requires checked_at, runtime_sha256 (reviewed runtime.env file
  hash), and true booleans scratch_only, egress_disabled, jobs_disabled,
  counts_match, schema_reviewed, upgrade_rehearsed and post_write_recovery_reviewed.

These are trusted administrator attestations. Enforce independent identity
and provenance in the host approval system. Strings alone cannot prove who
performed a restore. Invalidate both on unfreeze or any evidence change.
Do not reset timestamps to retry. Verify again immediately before activation.

    set -eu
    RPG_IMAGE=$(python3 -I /opt/solyx-rpg/stage.py verify "$SHA")
    export RPG_IMAGE
    docker compose --env-file /dev/null -f /opt/solyx-rpg/compose.yaml config --quiet

## Separately authorized activation and recovery

Keep public traffic closed. After verifying the installed Compose file,
external networks, existing storage and approved schema, the fixed web step is

    docker compose --env-file /dev/null -f /opt/solyx-rpg/compose.yaml up -d --wait --no-deps web

Confirm running image ID, /up HTTP 200 without redirects, DB connectivity,
TLS chain and canonical asset URLs. Test clean browser CSRF, password login,
/api/me, opt-in remember after restart, logout, both OAuth round trips,
classic gameplay and save persistence with an approved test account. These
checks can write data. Keep expedition_view absent or both switches off.
Reopen classic first. Only after separate opt-in set enabled=false and
tester_only=true and verify regular-user denial and tester fallback.

With old jobs stopped, after authorization for writes, start one of each

    docker compose --env-file /dev/null -f /opt/solyx-rpg/compose.yaml --profile jobs up -d --no-deps worker scheduler

Verify queue progress and failed jobs, scheduler execution and real private
channel authorization. Check receipt of the existing five-minute
websocket:heartbeat in BetterStack after cutover. The command can exit zero
on Pusher failure. Do not duplicate its probe or poll /api/status/websocket.
Observe all checks before routing public traffic. Keep private monitoring off
until the separate docs/RPG_PRIVATE_HEALTH.md procedure.

On failure close traffic, stop new writers and preserve evidence. Revert to
the saved exact image and runtime only if tested compatible with the current
schema and data. Keep exactly one scheduler. After any new writes retain a
new snapshot and log position, reconcile transactions, saves and queued work
in isolation and prefer a forward fix. Require owner-reviewed recovery and
validation before routing again. Never auto-restore over production, discard
new writes, drop a database, roll back migrations blindly or remove volumes.
