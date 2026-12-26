<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use App\Notifications\ClientResetPassword;
use App\Support\Phone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;

/**
 * A client: someone who buys (owner, 2026-10-27). Their enquiries stay on
 * leads; their purchases, sessions, plans and points hang off this row. They
 * can sign in to the client portal (guard `client`) once staff switch it on.
 */
class Client extends Authenticatable
{
    use BelongsToOrganization, Notifiable;

    protected $guarded = ['id', 'points', 'password', 'portal_enabled_at', 'remember_token'];

    /** The reset link points at the portal, not the staff sign-in. */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ClientResetPassword($token));
    }

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'photo' => AssetUrl::class,
            'birthdate' => 'date:Y-m-d',
            'is_vip' => 'boolean',
            'marketing_consent' => 'boolean',
            'points' => 'integer',
            'password' => 'hashed',
            'portal_enabled_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    /** Stored in one form, whatever was typed. */
    protected function phone(): Attribute
    {
        return Attribute::set(fn (?string $value) => Phone::normalize($value));
    }

    protected function email(): Attribute
    {
        return Attribute::set(fn (?string $value) => filled($value) ? mb_strtolower(trim($value)) : null);
    }

    public function fullName(): string
    {
        return trim($this->first_name.' '.$this->last_name);
    }

    public function photoPath(): ?string
    {
        return $this->getRawOriginal('photo');
    }

    public function hasPortal(): bool
    {
        return $this->portal_enabled_at !== null && $this->password !== null;
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /** @return HasMany<Lead, $this> */
    public function leads(): HasMany
    {
        return $this->hasMany(Lead::class);
    }

    /** @return HasMany<Sale, $this> */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    /** @return HasMany<ClientSession, $this> */
    public function sessions(): HasMany
    {
        return $this->hasMany(ClientSession::class)->latest('id');
    }

    /** @return HasMany<PaymentPlan, $this> */
    public function plans(): HasMany
    {
        return $this->hasMany(PaymentPlan::class)->latest('id');
    }

    /** @return HasMany<ClientPoint, $this> */
    public function pointEntries(): HasMany
    {
        return $this->hasMany(ClientPoint::class)->latest('id');
    }

    /**
     * Bookings made under any of the client's enquiries.
     *
     * @return Builder<Appointment>
     */
    public function appointments(): Builder
    {
        return Appointment::whereIn('lead_id', $this->leads()->select('id'));
    }

    /**
     * Adds (or takes away) points and keeps the running balance in step, in
     * one transaction. Never goes below zero.
     */
    public function addPoints(int $points, string $reason, ?Sale $sale = null, ?User $user = null): void
    {
        if ($points === 0) {
            return;
        }

        DB::transaction(function () use ($points, $reason, $sale, $user) {
            $balance = (int) self::whereKey($this->id)->lockForUpdate()->value('points');
            $points = max($points, -$balance);
            if ($points === 0) {
                return;
            }

            ClientPoint::create(['client_id' => $this->id, 'sale_id' => $sale?->id, 'points' => $points, 'reason' => $reason, 'user_id' => $user?->id]);
            self::whereKey($this->id)->update(['points' => $balance + $points]);
        });

        $this->refresh();
    }

    /**
     * The client for a sale: the one picked at the till, else the lead's
     * client (made on first purchase), else a walk-in matched or made by
     * phone. A sale with no name and no number has no client.
     */
    public static function forSale(?int $clientId, ?Lead $lead, ?string $name, ?string $phone, ?int $branchId): ?self
    {
        if ($clientId) {
            return self::find($clientId);
        }

        if ($lead) {
            if ($lead->client_id) {
                return $lead->client;
            }

            $client = self::match($lead->phone, $lead->email) ?? self::create([
                'first_name' => $lead->first_name,
                'last_name' => $lead->last_name,
                'email' => $lead->email,
                'phone' => $lead->phone,
                'branch_id' => $lead->branch_id ?? $branchId,
                'marketing_consent' => $lead->marketing_consent,
            ]);
            $lead->update(['client_id' => $client->id]);

            return $client;
        }

        if (blank($phone)) {
            return null;
        }

        [$first, $last] = array_pad(explode(' ', trim((string) $name) ?: 'Walk-in client', 2), 2, null);

        return self::match($phone, null) ?? self::create(['first_name' => $first, 'last_name' => $last, 'phone' => $phone, 'branch_id' => $branchId]);
    }

    public static function match(?string $phone, ?string $email): ?self
    {
        $phone = Phone::normalize($phone);
        $email = filled($email) ? mb_strtolower(trim($email)) : null;

        return ($phone ? self::where('phone', $phone)->first() : null)
            ?? ($email ? self::where('email', $email)->first() : null);
    }
}
