<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// A booking keeps the name of what was booked, like a receipt line, so the
// diary still reads after a service leaves the menu. Services also gain a
// sub-category for the grouped menu.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropForeign(['treatment_id']);
        });
        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('treatment_id')->nullable()->change();
            $table->foreign('treatment_id')->references('id')->on('treatments')->nullOnDelete();
            $table->string('service_name')->nullable()->after('treatment_id');
        });
        DB::table('appointments')
            ->join('treatments', 'treatments.id', '=', 'appointments.treatment_id')
            ->update(['appointments.service_name' => DB::raw('treatments.name')]);

        Schema::table('treatments', function (Blueprint $table) {
            $table->string('subcategory', 80)->nullable()->after('treatment_category_id');
        });
    }

    public function down(): void
    {
        Schema::table('treatments', function (Blueprint $table) {
            $table->dropColumn('subcategory');
        });
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropColumn('service_name');
        });
    }
};
