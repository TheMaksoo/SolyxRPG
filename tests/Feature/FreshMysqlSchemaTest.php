<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class FreshMysqlSchemaTest extends TestCase
{
    // Run this file alone with a dedicated, empty, disposable MySQL database.
    public function test_migrations_run_in_filename_order_on_an_empty_mysql_schema(): void
    {
        if (getenv('SOLYX_TEST_EMPTY_MYSQL') !== '1' || DB::getDriverName() !== 'mysql') {
            $this->markTestSkipped('Requires explicit opt-in and an empty scratch MySQL database.');
        }

        $this->assertSame([], DB::select('SHOW TABLES'));
        $this->artisan('migrate', ['--no-interaction' => true])->assertSuccessful();

        $this->assertTrue(Schema::hasColumns('skills', ['rank_levels', 'max_level']));
        $this->assertTrue(Schema::hasColumns('users', ['vip_cancel_at_period_end', 'stripe_subscription_id']));
        $this->assertTrue(Schema::hasColumn('error_logs', 'archived_at'));
    }
}
