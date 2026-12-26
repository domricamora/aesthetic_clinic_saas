<?php

use App\Support\OfferingsConversion;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Offerings (owner, 2026-10-27): packages built from products and services,
 * promotions built from packages, services and products, the sessions a
 * client has prepaid, and deferred or installment payment plans.
 */
return new class extends Migration
{
    public function up(): void
    {
        $terms = function (Blueprint $table) {
            // none | deferred | installment | both
            $table->string('payment_option', 12)->default('none');
            $table->unsignedTinyInteger('max_installments')->nullable();
            $table->decimal('min_down_percent', 5, 2)->nullable();
            $table->unsignedSmallInteger('deferred_days')->nullable(); // pay the rest within N days
        };

        Schema::create('packages', function (Blueprint $table) use ($terms) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('treatment_category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 160);
            $table->string('slug', 180);
            $table->string('summary', 255)->nullable();
            $table->text('description')->nullable();
            $table->json('details')->nullable(); // inclusions in words, one per line, for the website
            $table->string('badge', 40)->nullable();
            $table->string('image')->nullable();
            $table->decimal('price', 10, 2);
            $table->decimal('compare_at_price', 10, 2)->nullable(); // "regular price" printed on a flyer
            $table->unsignedSmallInteger('valid_days')->nullable(); // sessions expire N days after purchase
            $terms($table);
            $table->boolean('is_active')->default(true);
            $table->boolean('is_public')->default(true); // shown on the website
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
            $table->unique(['organization_id', 'slug']);
        });

        Schema::create('package_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('package_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10); // product | service
            $table->foreignId('product_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('treatment_id')->nullable()->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('quantity'); // units, or sessions
            $table->timestamps();
        });

        Schema::create('package_specialist', function (Blueprint $table) {
            $table->foreignId('package_id')->constrained()->cascadeOnDelete();
            $table->foreignId('specialist_id')->constrained()->cascadeOnDelete();
            $table->primary(['package_id', 'specialist_id']);
        });

        Schema::table('promotions', function (Blueprint $table) use ($terms) {
            $table->date('starts_on')->nullable()->after('badge');
            $table->unsignedInteger('max_participants')->nullable()->after('ends_on');
            // percent (off the regular total) | amount (pesos off) | price (a set promo price)
            $table->string('discount_type', 10)->nullable()->after('max_participants');
            $table->decimal('discount_value', 10, 2)->nullable()->after('discount_type');
            $terms($table);
            $table->boolean('is_public')->default(true)->after('is_active');
            $table->text('description')->nullable()->change(); // optional now; the items say what is in it
        });

        Schema::create('promotion_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('promotion_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10); // package | service | product
            $table->foreignId('package_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('treatment_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('quantity');
            $table->timestamps();
        });

        Schema::create('promotion_specialist', function (Blueprint $table) {
            $table->foreignId('promotion_id')->constrained()->cascadeOnDelete();
            $table->foreignId('specialist_id')->constrained()->cascadeOnDelete();
            $table->primary(['promotion_id', 'specialist_id']);
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->foreignId('package_id')->nullable()->after('product_id')->constrained()->nullOnDelete();
            $table->foreignId('promotion_id')->nullable()->after('package_id')->constrained()->nullOnDelete();
            // The published price when someone with pos.price_override changed it.
            $table->decimal('list_price', 10, 2)->nullable()->after('unit_price');
            $table->foreignId('price_set_by')->nullable()->after('list_price')->constrained('users')->nullOnDelete();
        });

        // Sessions a client has paid for and not used yet.
        Schema::create('client_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sale_item_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('treatment_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name'); // snapshot: the service, and the package it came in
            $table->unsignedSmallInteger('total');
            $table->unsignedSmallInteger('used')->default(0);
            $table->date('expires_on')->nullable();
            $table->timestamps();
            $table->index(['client_id', 'treatment_id']);
        });

        Schema::create('session_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained();
            $table->foreignId('user_id')->constrained();
            $table->foreignId('specialist_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('appointment_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedSmallInteger('quantity')->default(1);
            $table->decimal('cost', 10, 2)->default(0); // the recipe taken off the shelf
            $table->json('stock_shortfall')->nullable();
            $table->string('note', 255)->nullable();
            $table->timestamp('redeemed_at');
            $table->timestamps();
        });

        Schema::create('payment_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sale_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('branch_id')->constrained();
            $table->string('type', 12); // deferred | installment
            $table->decimal('down_payment', 10, 2)->default(0);
            $table->decimal('financed', 10, 2); // what is spread over the installments
            $table->unsignedTinyInteger('installments');
            $table->string('frequency', 10)->default('monthly'); // weekly | biweekly | monthly
            $table->string('status', 12)->default('active'); // active | completed | cancelled
            $table->string('note', 255)->nullable();
            $table->foreignId('user_id')->constrained();
            $table->timestamps();
            $table->index(['organization_id', 'status']);
        });

        Schema::create('plan_installments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_plan_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('sequence');
            $table->date('due_on');
            $table->decimal('amount', 10, 2);
            $table->decimal('paid', 10, 2)->default(0); // derived from the sale's payments, oldest first
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->index(['due_on']);
        });

        OfferingsConversion::run();

        // A promotion's one linked service is now its first item.
        Schema::table('promotions', fn (Blueprint $table) => $table->dropConstrainedForeignId('treatment_id'));
    }

    /**
     * Puts the tables back, but not the flyer rows that became packages:
     * up() moved those out of promotions. Restore them from a backup (or, on
     * a demonstration install, empty both tables and run the seeder).
     */
    public function down(): void
    {
        Schema::table('promotions', function (Blueprint $table) {
            $table->foreignId('treatment_id')->nullable()->constrained()->nullOnDelete();
        });
        DB::table('promotion_items')->where('kind', 'service')->orderBy('id')->get()->each(
            fn ($item) => DB::table('promotions')->where('id', $item->promotion_id)->whereNull('treatment_id')->update(['treatment_id' => $item->treatment_id]),
        );

        Schema::dropIfExists('plan_installments');
        Schema::dropIfExists('payment_plans');
        Schema::dropIfExists('session_redemptions');
        Schema::dropIfExists('client_sessions');
        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('price_set_by');
            $table->dropColumn('list_price');
            $table->dropConstrainedForeignId('promotion_id');
            $table->dropConstrainedForeignId('package_id');
        });
        Schema::dropIfExists('promotion_specialist');
        Schema::dropIfExists('promotion_items');
        Schema::table('promotions', fn (Blueprint $table) => $table->dropColumn([
            'starts_on', 'max_participants', 'discount_type', 'discount_value',
            'payment_option', 'max_installments', 'min_down_percent', 'deferred_days', 'is_public',
        ]));
        Schema::dropIfExists('package_specialist');
        Schema::dropIfExists('package_items');
        Schema::dropIfExists('packages');
    }
};
