<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A retail product a client can buy at the counter (plan.md §19, §21). */
class Product extends Model
{
    use BelongsToOrganization;

    /**
     * Dated price windows, each `{from, to, price}` (`YYYY-MM-DD`). Only honored
     * when `price_option` is `scheduled`; a fixed price always wins.
     *
     * @property-read list<array{from?: string, to?: string, price?: float}> $price_schedule
     */
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'price' => 'float',
            'cost' => 'float',
            'price_from' => 'float',
            'price_to' => 'float',
            'is_active' => 'boolean',
            'image' => AssetUrl::class,
            'price_schedule' => 'array',
        ];
    }

    /** Pricing modes for what the counter charges. */
    public const PRICE_FIXED = 'fixed';

    public const PRICE_RANGE = 'range';

    public const PRICE_SCHEDULED = 'scheduled';

    /**
     * The price the counter charges on a given date (`YYYY-MM-DD`).
     *
     * A fixed price always wins: when the item is priced as fixed, that is
     * what the register charges no matter what a range or a schedule also
     * says. Scheduled pricing overrides the anchor inside its date window;
     * otherwise the anchor price stands. Range pricing advertises
     * price_from/price_to as the bounds but charges the anchor price.
     *
     * @param  string|null  $date  `YYYY-MM-DD`. Defaults to today, so the
     *                             till charges what applies right now.
     */
    public function resolvePrice(?string $date = null): float
    {
        // Fixed price always wins, whatever else is configured.
        if ($this->price_option === self::PRICE_FIXED) {
            return (float) $this->price;
        }

        // A dated schedule entry overrides the anchor for its window.
        if ($this->price_option === self::PRICE_SCHEDULED && $date) {
            foreach ($this->price_schedule as $entry) {
                $entryPrice = (float) ($entry['price'] ?? 0);
                $from = $entry['from'] ?? null;
                $to = $entry['to'] ?? null;
                if ($entryPrice > 0 && $from !== null && $date >= $from
                    && ($to === null || $date <= $to)) {
                    return $entryPrice;
                }
            }
        }

        // Range pricing: the anchor price is what is charged; from/to are the
        // advertised bounds, shown beside it.
        return (float) $this->price;
    }

    /** A line shown beside the price when the item is not simply fixed-priced. */
    public function pricingNote(): ?string
    {
        return match ($this->price_option) {
            self::PRICE_RANGE => (string) ((float) $this->price_from.' – '.(float) $this->price_to),
            self::PRICE_SCHEDULED => 'Priced by date',
            default => null,
        };
    }

    public function getImageAttribute(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return asset('media/photos/placeholder/offer-placeholder.jpg');
        }

        return str_starts_with($value, 'http') ? $value : asset(ltrim($value, '/'));
    }

    /** @return HasMany<SaleItem, $this> */
    public function saleItems(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    /** @return HasMany<ProductBatch, $this> */
    public function batches(): HasMany
    {
        return $this->hasMany(ProductBatch::class);
    }

    /** @return HasMany<ProductStock, $this> */
    public function stocks(): HasMany
    {
        return $this->hasMany(ProductStock::class);
    }

    /** @return HasMany<InventoryMovement, $this> */
    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class);
    }

    /** The stored path, for finding the file on disk rather than serving it. */
    public function imagePath(): ?string
    {
        return $this->getRawOriginal('image');
    }

    /** What a branch holds, or null when the branch was never stocked. */
    public function stockAt(Branch $branch): ?ProductStock
    {
        return $this->stocks->firstWhere('branch_id', $branch->id);
    }

    public function onHandAt(Branch $branch): int
    {
        return (int) ($this->stockAt($branch)?->on_hand ?? 0);
    }

    /** @param  Builder<Product>  $query */
    public function scopeSellable(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
