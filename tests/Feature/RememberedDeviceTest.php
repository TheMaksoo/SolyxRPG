<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class RememberedDeviceTest extends TestCase
{
    private const LOGIN = ['email' => 'player@example.test', 'password' => 'Synthetic-Only-42'];
    private string $name;

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        config(['sanctum.stateful' => ['game.test'], 'session.secure' => true, 'session.domain' => null]);
        Schema::create('users', function ($t) {
            $t->id();
            $t->string('email');
            $t->string('password');
            $t->string('role')->default('player');
            $t->timestamp('banned_at')->nullable();
            $t->rememberToken();
            $t->timestamps();
        });
        foreach (['characters', 'social_accounts'] as $table) {
            Schema::create($table, function ($t) {
                $t->id();
                $t->foreignId('user_id');
            });
        }
        Schema::create('feature_flags', function ($t) {
            $t->id();
            $t->string('key');
            $t->boolean('enabled');
        });
        User::create(self::LOGIN);
        $this->name = Auth::guard('web')->getRecallerName();
    }

    private function visit($method, $path, $data = [], $cookies = [], $origin = 'https://game.test')
    {
        // Recreate a request boundary. Only the supplied encrypted cookies survive.
        Auth::forgetGuards();
        Auth::shouldUse('web');
        session()->flush();
        cookie()->flushQueuedCookies();

        return $this->call($method, $origin.'/api/'.$path, $data, $cookies, [], [
            'HTTP_ACCEPT' => 'application/json', 'HTTP_ORIGIN' => str_ends_with($path, '/callback') ? null : $origin,
        ]);
    }

    private function remember(): array
    {
        $login = $this->visit('POST', 'auth/login', self::LOGIN + ['remember' => true]);
        $login->assertOk()->assertJsonMissingPath('user.password')->assertJsonMissingPath('user.remember_token');
        $cookie = $login->getCookie($this->name, false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isSecure() && $cookie->isHttpOnly());
        $this->assertNull($cookie->getDomain());
        $this->assertSame('lax', $cookie->getSameSite());
        $this->assertEqualsWithDelta(30 * 86400, $cookie->getExpiresTime() - time(), 5);
        $this->assertStringNotContainsString(User::first()->getRememberToken(), $cookie->getValue());

        return [$this->name => $cookie->getValue()];
    }

    public function test_opt_in_only_on_secure_password_login(): void
    {
        $this->visit('GET', 'me')->assertUnauthorized();
        $this->visit('POST', 'auth/login', self::LOGIN)->assertOk()->assertCookieMissing($this->name);
        $this->visit('GET', 'me')->assertUnauthorized();
        $this->visit('POST', 'auth/login', ['password' => 'wrong', 'remember' => true] + self::LOGIN)
            ->assertStatus(422)->assertCookieMissing($this->name);
        $this->visit('POST', 'auth/login', self::LOGIN + ['remember' => true], [], 'http://game.test')
            ->assertStatus(422)->assertCookieMissing($this->name);
        $this->assertNull(User::first()->getRawOriginal('remember_token'));
    }

    public function test_restore_step_up_and_revocation(): void
    {
        $remember = $this->remember();
        $me = $this->visit('GET', 'me', [], $remember)->assertOk()->assertJsonPath('user.id', 1);
        $key = config('session.cookie');
        $session = [$key => $me->getCookie($key, false)->getValue()];
        $this->visit('GET', 'expedition/access', [], $session)->assertOk()->assertJsonPath('enabled', false);
        $this->visit('GET', 'gm/metrics', [], $session)->assertStatus(423);
        $this->visit('GET', 'gm/metrics', [], $remember)->assertStatus(423);
        $this->visit('POST', 'store/checkout', [], $session)->assertStatus(423);
        $this->visit('DELETE', 'me', [], $session)->assertStatus(423);
        $this->visit('GET', 'auth/google/callback', [], $session)->assertRedirect('/settings?confirm_password=1');
        $this->visit('POST', 'auth/confirm-password', ['password' => 'wrong'], $session)->assertStatus(422);
        $this->visit('POST', 'me/tester-mode', [], $session)->assertStatus(423);
        $ok = $this->visit('POST', 'auth/confirm-password', ['password' => self::LOGIN['password']], $session)->assertNoContent();
        $session = [$key => $ok->getCookie($key, false)->getValue()];
        $this->visit('GET', 'gm/metrics', [], $session)->assertForbidden();
        $this->travel(16)->minutes();
        $this->visit('GET', 'gm/metrics', [], $session)->assertStatus(423);
        $this->visit('POST', 'auth/logout', [], $remember)->assertOk()->assertCookieExpired($this->name);
        $this->visit('GET', 'me', [], $remember)->assertUnauthorized();
        $this->visit('GET', 'me', [], $session)->assertUnauthorized();
    }

    public function test_ban_revokes_cookie_and_blocks_a_new_remembered_login(): void
    {
        $remember = $this->remember();
        $user = User::first();
        $user->banned_at = now();
        $user->save();
        $this->visit('GET', 'me', [], $remember)->assertUnauthorized();
        $this->visit('POST', 'auth/login', self::LOGIN + ['remember' => true])
            ->assertForbidden()->assertCookieMissing($this->name);
    }

    public function test_unchecked_login_clears_a_previously_remembered_cookie(): void
    {
        $remember = $this->remember();
        $this->visit('POST', 'auth/login', self::LOGIN + ['remember' => false], $remember)
            ->assertOk()->assertCookieExpired($this->name);
    }

    public function test_password_change_invalidates_remembered_login(): void
    {
        $remember = $this->remember();
        User::first()->update(['password' => 'Changed-Only-43']);
        $this->visit('GET', 'me', [], $remember)->assertUnauthorized();
    }
}
