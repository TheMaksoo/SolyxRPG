<?php

namespace Tests\Feature;

use App\Models\FeatureFlag;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ExpeditionAccessTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Schema::dropIfExists('feature_flags');
        Schema::dropIfExists('characters');
        Schema::dropIfExists('users');
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('password');
            $table->string('role')->default('player');
            $table->boolean('is_tester')->default(false);
            $table->boolean('tester_mode_disabled')->default(false);
            $table->foreignId('active_character_id')->nullable();
            $table->timestamp('banned_at')->nullable();
            $table->timestamps();
        });
        Schema::create('characters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->unsignedBigInteger('playtime_seconds')->default(0);
            $table->timestamp('last_active_at')->nullable();
            $table->timestamps();
        });
        Schema::create('feature_flags', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('name');
            $table->boolean('enabled')->default(false);
            $table->boolean('tester_only')->default(false);
            $table->timestamps();
        });
    }

    private function player(string $role = 'player', bool $character = true, bool $banned = false): User
    {
        $id = DB::table('users')->insertGetId([
            'name' => 'Fixture', 'email' => uniqid('fixture-').'@example.test',
            'password' => 'unused-fixture-hash', 'role' => $role,
            'banned_at' => $banned ? now() : null,
        ]);
        if ($character) {
            $characterId = DB::table('characters')->insertGetId(['user_id' => $id]);
            DB::table('users')->where('id', $id)->update(['active_character_id' => $characterId]);
        }
        return User::findOrFail($id);
    }

    public function test_guest_and_banned_account_cannot_read_gate(): void
    {
        $this->getJson('/api/expedition/access')->assertUnauthorized();
        $this->actingAs($this->player(banned: true))->getJson('/api/expedition/access')->assertForbidden();
    }

    public function test_missing_and_disabled_flag_is_off_even_for_owner(): void
    {
        $this->actingAs($this->player('owner'));
        $this->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => false]);
        FeatureFlag::create(['key' => 'expedition_view', 'name' => 'Expedition']);
        $this->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => false]);
    }

    public function test_tester_only_is_not_accessible_to_regular_player(): void
    {
        FeatureFlag::create(['key' => 'expedition_view', 'name' => 'Expedition', 'enabled' => false, 'tester_only' => true]);
        $this->actingAs($this->player())->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => false]);
        $this->actingAs($this->player('owner'))->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => true]);
    }

    public function test_flag_and_active_character_required_and_rechecked(): void
    {
        $flag = FeatureFlag::create(['key' => 'expedition_view', 'name' => 'Expedition', 'enabled' => true]);
        $this->actingAs($this->player(character: false))->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => false]);
        $this->actingAs($this->player())->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => true]);
        $flag->update(['enabled' => false, 'tester_only' => false]);
        $this->getJson('/api/expedition/access')->assertOk()->assertExactJson(['enabled' => false]);
    }

    public function test_seeder_creates_default_off_without_overwriting_existing_choice(): void
    {
        $this->seed(\Database\Seeders\FeatureFlagSeeder::class);
        $flag = FeatureFlag::where('key', 'expedition_view')->firstOrFail();
        $this->assertFalse($flag->enabled);
        $this->assertFalse($flag->tester_only);
        $flag->update(['tester_only' => true]);
        $this->seed(\Database\Seeders\FeatureFlagSeeder::class);
        $this->assertTrue($flag->fresh()->tester_only);
    }
}
