<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Allow a booking request to await staff assignment. */
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropForeign(['specialist_id']);
            $table->foreignId('specialist_id')->nullable()->change();
            $table->foreign('specialist_id')->references('id')->on('specialists')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropForeign(['specialist_id']);
            $table->foreignId('specialist_id')->nullable(false)->change();
            $table->foreign('specialist_id')->references('id')->on('specialists');
        });
    }
};
