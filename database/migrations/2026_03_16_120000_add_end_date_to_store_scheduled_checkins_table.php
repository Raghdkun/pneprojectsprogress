<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('store_scheduled_checkins')) {
            return;
        }

        if (! Schema::hasColumn('store_scheduled_checkins', 'end_date')) {
            Schema::table('store_scheduled_checkins', function (Blueprint $table) {
                $table->date('end_date')->nullable()->after('scheduled_date');
            });
        }

        DB::table('store_scheduled_checkins')
            ->whereNull('end_date')
            ->update([
                'end_date' => DB::raw('scheduled_date'),
            ]);
    }

    public function down(): void
    {
        if (! Schema::hasTable('store_scheduled_checkins')) {
            return;
        }

        if (Schema::hasColumn('store_scheduled_checkins', 'end_date')) {
            Schema::table('store_scheduled_checkins', function (Blueprint $table) {
                $table->dropColumn('end_date');
            });
        }
    }
};
