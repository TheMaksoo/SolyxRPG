<?php

namespace Tests\Feature;

use Illuminate\Foundation\ArrayMaintenanceMode;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GateViewsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => false]);
    }

    public static function statuses(): array
    {
        return array_map(fn ($code) => [$code], [401, 402, 403, 404, 410, 419, 429, 500, 502, 503]);
    }

    #[DataProvider('statuses')]
    public function test_http_errors_are_self_contained_and_api_errors_remain_json(int $code): void
    {
        $fail = static function () use ($code) {
            if ($code === 500) {
                throw new \RuntimeException('internal-marker');
            }
            if ($code === 419) {
                throw new TokenMismatchException('internal-marker');
            }
            abort($code, 'internal-marker', $code === 429 ? ['Retry-After' => '60'] : []);
        };
        Route::post('/test/gates', $fail);
        Route::post('/api/test/gates', $fail);

        $web = $this->post('/test/gates?ref=private-marker')
            ->assertStatus($code)->assertSee("ERROR {$code}")->assertSee('SOLYX')
            ->assertDontSee('internal-marker')->assertDontSee('private-marker')
            ->assertDontSee('<script', false)->assertDontSee('https://')->assertDontSee('http://');
        $json = $this->postJson('/api/test/gates')
            ->assertStatus($code)->assertJsonStructure(['message'])->assertDontSee('SOLYX');
        if ($code === 429) {
            $web->assertHeader('Retry-After', '60');
            $json->assertHeader('Retry-After', '60');
        }
    }

    public function test_real_missing_links_and_existing_game_routes(): void
    {
        $this->get('/missing-trail')->assertNotFound()->assertSee('This trail ends here');
        $this->get('/no/such/page')->assertNotFound()->assertSee('href="/"', false);
        $this->getJson('/api/missing-trail')->assertNotFound()->assertJsonStructure(['message']);
        $this->get('/manifest.webmanifest')->assertOk()->assertJsonPath('name', 'Solyx RPG');

        // Catch drift between the server fallback and the SPA, including nested routes.
        foreach (['router.js', 'navigation.js'] as $source) {
            preg_match_all("~\\bpath:\\s*'([^']+)'~", file_get_contents(resource_path('js/'.$source)), $matches);
            $this->assertNotEmpty($matches[1]);
            foreach (array_unique($matches[1]) as $path) {
                if (! str_contains($path, '://')) {
                    $url = '/'.ltrim(str_replace(':id', '42', $path), '/');
                    $this->get($url)->assertOk()->assertViewIs('welcome');
                }
            }
        }
    }

    public function test_construction_template_can_be_prerendered_with_the_game_icon(): void
    {
        $page = view('errors.construction')->render();
        $this->assertStringContainsString('under construction', $page);
        $this->assertStringContainsString('data:image/png;base64,'.base64_encode(
            file_get_contents(public_path('images/solyx-icon.png'))
        ), $page);
        $this->assertStringNotContainsString('<a ', $page);
    }

    public function test_maintenance_blocks_game_and_preserves_retry_and_json_responses(): void
    {
        // Never touch a real maintenance file, even when tests share a checkout.
        config(['app.maintenance.driver' => 'array']);
        $mode = $this->app->maintenanceMode();
        $this->assertInstanceOf(ArrayMaintenanceMode::class, $mode);
        $mode->activate(['retry' => 90]);
        try {
            foreach (['/', '/battle', '/expedition'] as $path) {
                $this->get($path)->assertStatus(503)->assertHeader('Retry-After', '90')
                    ->assertSee('The gates are closed')->assertDontSee('<a ', false);
            }
            $this->getJson('/api/me')->assertStatus(503)->assertHeader('Retry-After', '90')
                ->assertJsonStructure(['message'])->assertDontSee('SOLYX');
        } finally {
            $mode->deactivate();
        }
        $this->get('/battle')->assertOk()->assertViewIs('welcome');
    }
}
