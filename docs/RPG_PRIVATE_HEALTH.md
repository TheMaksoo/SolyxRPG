# Private Solyx RPG operational snapshot v1
For the private Life OS collector only; never activate by placing a bearer in
browser storage or exposing the RPG service secret to the user portal. Existing
`GET /up` is framework app liveness, not proof of database, queue, or workers.
Existing `GET /api/status/websocket` is public/rate-limited (30/min), makes a
real Pusher API probe and returns HTTP 200 `{"status":"ok"}` or 503
`{"status":"unreachable"}`; a scheduled 5-minute BetterStack heartbeat already
uses that service. Do not have a new collector poll Pusher unnecessarily.
`GET /api/gm/metrics` is authenticated GM revenue metrics, **not an
operational monitoring source**, and must not be used by this collector.
No existing player, revenue, support, audit, or GM API should be exposed.

New bounded `GET /api/status/collector` is **disabled by default** and has no
write path. It requires server-configured private HTTPS connectivity from an
exact literal collector peer IP (`REMOTE_ADDR`, not forwarded user identity)
and the SHA-256 digest of a dedicated 32+ random-byte base64url token. Never
reuse a game session, payment secret, GM token or Pusher key. The only intended
bearer scope is the aggregate snapshot; this token has no privileges in the
game's authenticated APIs. Request rate limited 6/min; response no-store; all
invalid/disabled cases return 404.

Commissioning by an authorized server operator, only after private network and
TLS verification (no activation performed in this PR):

- Private route/firewall restricted to one collector, never expose on public DNS.
  Configure trusted TLS terminator correctly if using a private trusted proxy.
  The actual immediately connected private peer must match the configured IP;
  do **not** allowlist a shared public ingress/proxy or rely on X-Forwarded-For.
- Set `SOLYX_RPG_HEALTH_ENABLED=false` initially, set
  `SOLYX_RPG_HEALTH_TOKEN_SHA256` to the lowercase SHA-256 digest (not raw bearer),
  and `SOLYX_RPG_HEALTH_PRIVATE_IPS` to exact comma-separated literal private
  addresses (RFC 1918, IPv6 ULA, loopback only; no CIDRs/hostnames).
- Store raw bearer in the independent collector's protected secret store.
  Send it only over private validated HTTPS, never query parameters, logs, repo
  or client data. Enable only after a negative test verifying public ingress
  cannot use the route and missing/wrong credential or wrong IP fails. Use
  operator review and record deployment/rollback. Disable or change digest to
  immediately revoke; rotation requires changing the collector secret.

Example **fictional** snapshot:

```json
{
  "version": 1,
  "observed_at": "2026-01-01T10:00:00+00:00",
  "service": "solyx-rpg",
  "checks": {"application": "ok", "database": "ok", "queue": "ok"},
  "queue_counts": {"pending": 2, "failed": 0}
}
```

- Application is measured by the response; database uses a fixed read-only
  `SELECT 1`. On failure database is `unreachable`, queue is
  `unavailable`, counts null, and response HTTP 503. Invalid/unavailable
  snapshots must not be shown as healthy history.
- Queue counts are only for the existing default database driver when jobs and
  failed jobs are on the same default database. Pending is unreserved jobs
  (includes delayed jobs); failed is the persisted unresolved/history table
  count. A nonzero failed count is `degraded`; no claim of current error rate.
  `ok` means both counts were readable and failed count zero, not proof workers
  or scheduler are running. Unconfigured/other driver/missing table/query
  failure => `unavailable`, counts null (never zero). No raw job payload,
  exception message, player, credential, SQL or host identity returned.
- No WebSocket duplicate probe, public IP, unofficial uptime, infrastructure
  agent command, privileged GM API, player count, location, traffic or revenue
  exposed. Collector can combine independently verified periodic snapshots for
  availability/timing; no invented metrics or actual private stage activation.
