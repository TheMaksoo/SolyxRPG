<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // On clean installs, the later create_error_logs migration owns this column.
        if (! Schema::hasTable('error_logs')) {
            return;
        }

        Schema::table('error_logs', function (Blueprint $table) {
            $table->timestamp('archived_at')->nullable()->after('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // On clean installs, the later create_error_logs migration owns this column.
        if (! Schema::hasTable('error_logs')) {
            return;
        }

        Schema::table('error_logs', function (Blueprint $table) {
            $table->dropColumn('archived_at');
        });
    }
};
