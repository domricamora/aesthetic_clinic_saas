<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Sessions of one service a client has paid for (from a package or a
 * promotion). Each one used is a SessionRedemption, which takes the service's
 * recipe off the shelf of the branch that gives it.
 *
 * @property CarbonImmutable|null $expires_on
 */
class ClientSession extends Model
{
    use BelongsToOrganization;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['total' => 'integer', 'used' => 'integer', 'expires_on' => 'date:Y-m-d'];
    }

    /** @return BelongsTo<Client, $this> */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /** @return BelongsTo<Treatment, $this> */
    public function treatment(): BelongsTo
    {
        return $this->belongsTo(Treatment::class);
    }

    /** @return BelongsTo<SaleItem, $this> */
    public function saleItem(): BelongsTo
    {
        return $this->belongsTo(SaleItem::class);
    }

    /** @return HasMany<SessionRedemption, $this> */
    public function redemptions(): HasMany
    {
        return $this->hasMany(SessionRedemption::class)->latest('redeemed_at');
    }

    public function remaining(): int
    {
        return max(0, $this->total - $this->used);
    }

    public function isExpired(): bool
    {
        return $this->expires_on !== null && $this->expires_on->endOfDay()->isPast();
    }

    /** @param  Builder<ClientSession>  $query */
    public function scopeOpen(Builder $query): void
    {
        $query->whereColumn('used', '<', 'total')
            ->where(fn (Builder $q) => $q->whereNull('expires_on')->orWhere('expires_on', '>=', now()->toDateString()));
    }
}
