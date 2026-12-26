<?php

use App\Support\Phone;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Clients: the people who buy (owner, 2026-10-27). A lead is an enquiry and
 * stays one; a lead that buys gets a client, and one client can have many
 * enquiries. Clients may sign in to their own portal (guard `client`).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete(); // home branch
            $table->string('first_name', 80);
            $table->string('last_name', 80)->nullable();
            $table->string('email', 160)->nullable();
            $table->string('phone', 20)->nullable(); // +639171234567
            $table->date('birthdate')->nullable();
            $table->string('gender', 20)->nullable();
            $table->string('address', 255)->nullable();
            $table->string('photo')->nullable();
            $table->text('notes')->nullable();
            $table->boolean('is_vip')->default(false);
            $table->integer('points')->default(0); // kept in step with client_points
            $table->boolean('marketing_consent')->default(false);
            $table->string('password')->nullable();
            $table->timestamp('portal_enabled_at')->nullable();
            $table->timestamp('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
            $table->unique(['organization_id', 'email']);
            $table->unique(['organization_id', 'phone']);
            $table->index(['organization_id', 'last_name', 'first_name']);
        });

        Schema::create('client_points', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sale_id')->nullable()->constrained()->nullOnDelete();
            $table->integer('points');
            $table->string('reason', 160);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('leads', function (Blueprint $table) {
            $table->foreignId('client_id')->nullable()->after('organization_id')->constrained()->nullOnDelete();
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->foreignId('client_id')->nullable()->after('lead_id')->constrained()->nullOnDelete();
        });

        $this->backfill();
    }

    /** Every lead that bought, and every named walk-in sale with a phone, becomes a client. */
    private function backfill(): void
    {
        $byPhone = [];
        $byEmail = [];

        $make = function (int $org, array $row) use (&$byPhone, &$byEmail): int {
            $phone = Phone::normalize($row['phone'] ?? null);
            $email = filled($row['email'] ?? null) ? mb_strtolower(trim($row['email'])) : null;

            $id = ($phone ? ($byPhone[$org][$phone] ?? null) : null) ?? ($email ? ($byEmail[$org][$email] ?? null) : null);
            if ($id) {
                return $id;
            }

            $id = DB::table('clients')->insertGetId([
                'organization_id' => $org,
                'branch_id' => $row['branch_id'] ?? null,
                'first_name' => mb_substr(($row['first_name'] ?? null) ?: 'Client', 0, 80),
                'last_name' => filled($row['last_name'] ?? null) ? mb_substr($row['last_name'], 0, 80) : null,
                'email' => $email,
                'phone' => $phone,
                'marketing_consent' => (bool) ($row['marketing_consent'] ?? false),
                'is_vip' => ($row['stage'] ?? null) === 'vip',
                'created_at' => $row['created_at'] ?? now(),
                'updated_at' => now(),
            ]);
            if ($phone) {
                $byPhone[$org][$phone] = $id;
            }
            if ($email) {
                $byEmail[$org][$email] = $id;
            }

            return $id;
        };

        $buyers = DB::table('leads')->whereIn('id', DB::table('sales')->whereNotNull('lead_id')->select('lead_id'))->orderBy('id')->get();
        foreach ($buyers as $lead) {
            $client = $make($lead->organization_id, (array) $lead);
            DB::table('leads')->where('id', $lead->id)->update(['client_id' => $client]);
            DB::table('sales')->where('lead_id', $lead->id)->update(['client_id' => $client]);
        }

        $walkIns = DB::table('sales')->whereNull('client_id')->whereNotNull('client_phone')->where('client_phone', '!=', '')->orderBy('id')->get();
        foreach ($walkIns as $sale) {
            [$first, $last] = array_pad(explode(' ', trim((string) $sale->client_name) ?: 'Client', 2), 2, null);
            $client = $make($sale->organization_id, ['first_name' => $first, 'last_name' => $last, 'phone' => $sale->client_phone, 'branch_id' => $sale->branch_id, 'created_at' => $sale->created_at]);
            DB::table('sales')->where('id', $sale->id)->update(['client_id' => $client]);
        }
    }

    public function down(): void
    {
        Schema::table('sales', fn (Blueprint $table) => $table->dropConstrainedForeignId('client_id'));
        Schema::table('leads', fn (Blueprint $table) => $table->dropConstrainedForeignId('client_id'));
        Schema::dropIfExists('client_points');
        Schema::dropIfExists('clients');
    }
};
