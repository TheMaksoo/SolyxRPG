<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CollectorHealthController extends Controller
{
    /** Strictly private, aggregate and read-only; existing public /up and websocket checks unchanged. */
    public function __invoke(Request $request)
    {
        $ip = (string) $request->server('REMOTE_ADDR', '');
        $expected = config('rpg_health.token_sha256');
        $token = $request->bearerToken();

        abort_unless(
            config('rpg_health.enabled') === true
            && $request->isSecure()
            && self::privateIp($ip)
            && in_array($ip, config('rpg_health.private_ips', []), true)
            && is_string($expected) && preg_match('/\A[a-f0-9]{64}\z/D', $expected) === 1
            && is_string($token) && preg_match('/\A[A-Za-z0-9_-]{43,128}\z/D', $token) === 1
            && hash_equals($expected, hash('sha256', $token)),
            404
        );

        $database = 'ok';
        try {
            DB::select('SELECT 1');
        } catch (\Throwable) {
            $database = 'unreachable';
        }

        // Queue storage visibility, not worker heartbeat. Only the known database queue is eligible.
        // Do not infer queue status from an absent/empty table, driver config or unrelated log data.
        $queue = 'unavailable';
        $counts = null;
        if ($database === 'ok' && config('queue.default') === 'database'
            && config('queue.connections.database.driver') === 'database'
            && config('queue.failed.driver') === 'database-uuids'
            && config('queue.connections.database.connection') === null
            && config('queue.failed.database') === config('database.default')) {
            try {
                $pending = DB::table(config('queue.connections.database.table', 'jobs'))->whereNull('reserved_at')->count();
                $failed = DB::table(config('queue.failed.table', 'failed_jobs'))->count();
                $counts = ['pending' => $pending, 'failed' => $failed];
                $queue = $failed > 0 ? 'degraded' : 'ok';
            } catch (\Throwable) {
                // Missing tables or any failure: unavailable, never zero or healthy.
            }
        }

        return response()->json([
            'version' => 1,
            'observed_at' => now()->utc()->toIso8601String(),
            'service' => 'solyx-rpg',
            'checks' => [
                'application' => 'ok',
                'database' => $database,
                'queue' => $queue,
            ],
            'queue_counts' => $counts,
        ], $database === 'ok' ? 200 : 503)
            ->header('Cache-Control', 'no-store');
    }

    private static function privateIp(string $ip): bool
    {
        $packed = @inet_pton($ip);
        if ($packed === false) {
            return false;
        }
        if (strlen($packed) === 4) {
            $octets = array_values(unpack('C*', $packed));
            return $octets[0] === 10
                || $octets[0] === 127
                || ($octets[0] === 172 && $octets[1] >= 16 && $octets[1] <= 31)
                || ($octets[0] === 192 && $octets[1] === 168);
        }
        // IPv6 unique-local or loopback only; IPv4-mapped addresses must use the exact IPv4 spelling.
        return (ord($packed[0]) & 0xfe) === 0xfc || $packed === inet_pton('::1');
    }
}
