<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sessions in one purchase of a service (owner, 2026-10-27): a course such as
 * 6 laser sessions. More than one puts the course on the client's profile,
 * where the session tracker follows it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('treatments', function (Blueprint $table) {
            $table->unsignedSmallInteger('sessions')->default(1)->after('duration_minutes');
        });
    }

    public function down(): void
    {
        Schema::table('treatments', fn (Blueprint $table) => $table->dropColumn('sessions'));
    }
};
