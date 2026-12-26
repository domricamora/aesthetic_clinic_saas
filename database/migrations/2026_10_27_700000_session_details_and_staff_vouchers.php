<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Each session given, in full (owner, 2026-10-27): who attended, when it ran,
 * the add-ons and the client's requests; and staff commission vouchers, a
 * fixed amount or a percent, paid with the next pay run.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('session_redemptions', function (Blueprint $table) {
            $table->foreignId('employee_id')->nullable()->after('specialist_id')->constrained()->nullOnDelete(); // attending staff
            $table->time('started_at')->nullable()->after('redeemed_at');
            $table->time('ended_at')->nullable()->after('started_at');
            $table->string('add_ons', 255)->nullable()->after('ended_at');
            $table->string('requests', 500)->nullable()->after('add_ons');
        });

        Schema::create('staff_vouchers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('session_redemption_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 10); // fixed | percent
            $table->decimal('rate', 10, 2); // pesos, or a percent
            $table->decimal('basis', 10, 2)->nullable(); // what a percent is of
            $table->decimal('amount', 10, 2); // what is paid
            $table->string('reason', 160);
            $table->string('status', 10)->default('open'); // open | scheduled | paid | void
            $table->foreignId('payslip_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
            $table->index(['organization_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_vouchers');
        Schema::table('session_redemptions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('employee_id');
            $table->dropColumn(['started_at', 'ended_at', 'add_ons', 'requests']);
        });
    }
};
