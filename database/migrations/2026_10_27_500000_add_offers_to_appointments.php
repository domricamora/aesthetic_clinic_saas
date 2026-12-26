<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A booking can be for a package or a promotion, not only a service (owner, 2026-10-27). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('package_id')->nullable()->after('treatment_id')->constrained()->nullOnDelete();
            $table->foreignId('promotion_id')->nullable()->after('package_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('promotion_id');
            $table->dropConstrainedForeignId('package_id');
        });
    }
};
