<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pricing options for the items the clinic sells at the counter:
 * a fixed price, a price range, or a date-scheduled price. A fixed price
 * always wins whenever pricing conflicts.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->enum('price_option', ['fixed', 'range', 'scheduled'])
                ->default('fixed')
                ->after('price');
            $table->decimal('price_from', 10, 2)->nullable()->after('price_option');
            $table->decimal('price_to', 10, 2)->nullable()->after('price_from');
            $table->json('price_schedule')->nullable()->after('price_to');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['price_option', 'price_from', 'price_to', 'price_schedule']);
        });
    }
};
