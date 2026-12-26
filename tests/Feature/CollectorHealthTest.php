<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class CollectorHealthTest extends TestCase
{
    private const TOKEN = 'fixture-token-only_123456789012345678901234567890123456';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'rpg_health.enabled' => false,
            'rpg_health.token_sha256' => hash('sha256', self::TOKEN),
            'rpg_health.private_ips' => ['192.168.10.3'],
            'queue.default' => 'database',
            'queue.connections.database.driver' => 'database',
            'queue.connections.database.connection' => null,
            'queue.connections.database.table' => 'jobs',
            'queue.failed.driver' => 'database-uuids',
            'queue.failed.database' => 'sqlite',
            'queue.failed.table' => 'failed_jobs',
        ]);
    }

    private function requestHealth(string $ip = '192.168.10.3', bool $secure = true, string $token = self::TOKEN)
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip, 'HTTPS' => $secure ? 'on' : 'off'])
            ->withHeaders(['Authorization' => 'Bearer '.$token, 'X-Forwarded-For' => '192.168.10.3'])
            ->getJson(($secure ? 'https' : 'http').'://localhost/api/status/collector');
    }

    public function test_default_off_and_private_https_exact_address_and_dedicated_token_required(): void
    {
        $this->requestHealth()->assertNotFound();
        config(['rpg_health.enabled' => true]);
        $this->requestHealth(secure: false)->assertNotFound();
        $this->requestHealth(ip: '192.168.10.4')->assertNotFound();
        $this->requestHealth(token: 'wrong-token_123456789012345678901234567890123456')->assertNotFound();
        config(['rpg_health.private_ips' => ['8.8.8.8']]);
        $this->requestHealth(ip: '8.8.8.8')->assertNotFound();
        config(['rpg_health.private_ips' => ['192.168.10.3'], 'rpg_health.token_sha256' => 'invalid']);
        $this->requestHealth()->assertNotFound();
    }

    public function test_valid_private_snapshot_measures_database_and_unknown_queue_without_fake_counts(): void
    {
        config(['rpg_health.enabled' => true]);
        $response = $this->requestHealth()->assertOk()->assertJsonPath('version', 1)
            ->assertJsonPath('service', 'solyx-rpg')->assertJsonPath('checks.application', 'ok')
            ->assertJsonPath('checks.database', 'ok')->assertJsonPath('checks.queue', 'unavailable')
            ->assertJsonPath('queue_counts', null)->assertJsonStructure(['observed_at']);
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $this->assertStringNotContainsString(self::TOKEN, $response->getContent());
    }

    public function test_database_failure_returns_503_and_unavailable_queue(): void
    {
        config(['rpg_health.enabled' => true]);
        DB::shouldReceive('select')->once()->with('SELECT 1')->andThrow(new \RuntimeException('private failure details'));
        $response = $this->requestHealth()->assertStatus(503)
            ->assertJsonPath('checks.database', 'unreachable')
            ->assertJsonPath('checks.queue', 'unavailable')->assertJsonPath('queue_counts', null);
        $this->assertStringNotContainsString('private failure details', $response->getContent());
    }

    public function test_queue_aggregate_is_measured_without_payload_or_mutation(): void
    {
        config(['rpg_health.enabled' => true]);
        Schema::create('jobs', function (Blueprint $table) {
            $table->id(); $table->unsignedInteger('reserved_at')->nullable(); $table->string('payload');
        });
        Schema::create('failed_jobs', function (Blueprint $table) {
            $table->id(); $table->string('exception');
        });
        DB::table('jobs')->insert([['reserved_at' => null, 'payload' => 'private'], ['reserved_at' => 1, 'payload' => 'secret']]);
        DB::table('failed_jobs')->insert(['exception' => 'private']);
        $response = $this->requestHealth()->assertOk()->assertJsonPath('checks.queue', 'degraded')
            ->assertJsonPath('queue_counts.pending', 1)->assertJsonPath('queue_counts.failed', 1);
        $this->assertStringNotContainsString('private', $response->getContent());
        $this->assertStringNotContainsString('secret', $response->getContent());
        $this->assertDatabaseCount('jobs', 2);
        $this->assertDatabaseCount('failed_jobs', 1);
    }
}
