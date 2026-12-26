<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A promotion (plan.md §9, §36, §83; rebuilt 2026-10-27): packages, services
 * and products sold together at an advertised discount, for a run of dates
 * (either end may be open) and optionally to a limited number of clients.
 * Copy stays modest: what is included, until when, what to ask about first.
 *
 * @property CarbonImmutable|null $starts_on
 * @property CarbonImmutable|null $ends_on
 */
class Promotion extends Model
{
    use BelongsToOrganization;

    public const DISCOUNTS = [
        'percent' => 'Percent off',
        'amount' => 'Pesos off',
        'price' => 'Promo price',
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['image' => AssetUrl::class,
            'details' => 'array',
            'starts_on' => 'date:Y-m-d',
            'ends_on' => 'date:Y-m-d',
            'max_participants' => 'integer',
            'discount_value' => 'float',
            'min_down_percent' => 'float',
            'is_active' => 'boolean',
            'is_public' => 'boolean',
        ];
    }

    public function getImageAttribute(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return asset('media/photos/placeholder/offer-placeholder.jpg');
        }

        return str_starts_with($value, 'http') ? $value : asset(ltrim($value, '/'));
    }

    /** @return BelongsTo<TreatmentCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(TreatmentCategory::class, 'treatment_category_id');
    }

    /** @return HasMany<PromotionItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(PromotionItem::class);
    }

    /** @return BelongsToMany<Specialist, $this> nobody named = anyone at the branch */
    public function specialists(): BelongsToMany
    {
        return $this->belongsToMany(Specialist::class);
    }

    /** @return HasMany<SaleItem, $this> */
    public function saleItems(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    /** @return HasMany<Appointment, $this> */
    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function imagePath(): ?string
    {
        return $this->getRawOriginal('image');
    }

    /** What the items cost bought one by one, at today's list prices. */
    public function regularTotal(): float
    {
        return round((float) $this->items->sum(fn (PromotionItem $i) => $i->unitPrice() * $i->quantity), 2);
    }

    /** The advertised price, worked out from the regular total and the discount. */
    public function price(): float
    {
        $regular = $this->regularTotal();
        $value = (float) $this->discount_value;

        return round(max(0, match ($this->discount_type) {
            'percent' => $regular * (1 - min(max($value, 0), 100) / 100),
            'amount' => $regular - $value,
            'price' => $value,
            default => $regular,
        }), 2);
    }

    /** "20% off", "₱500 off", "Promo price ₱5,000" */
    public function discountLabel(): ?string
    {
        $peso = config('clinic.currency_symbol', '₱');

        return match ($this->discount_type) {
            'percent' => rtrim(rtrim(number_format((float) $this->discount_value, 2), '0'), '.').'% off',
            'amount' => $peso.number_format((float) $this->discount_value).' off',
            'price' => 'Promo price '.$peso.number_format((float) $this->discount_value),
            default => null,
        };
    }

    /** Clients who have bought it (receipts that were not voided or refunded). */
    public function participants(): int
    {
        return (int) $this->saleItems()->whereHas('sale', fn (Builder $q) => $q->whereNotIn('status', ['void', 'refunded']))->distinct()->count('sale_id');
    }

    /** off | scheduled | ended | full | running */
    public function state(?int $participants = null): string
    {
        $today = now()->startOfDay();

        return match (true) {
            ! $this->is_active => 'off',
            $this->starts_on !== null && $this->starts_on->isAfter($today) => 'scheduled',
            $this->ends_on !== null && $this->ends_on->isBefore($today) => 'ended',
            $this->max_participants !== null && ($participants ?? $this->participants()) >= $this->max_participants => 'full',
            default => 'running',
        };
    }

    /**
     * On the website: switched on, public, and not over (a scheduled one shows as coming).
     *
     * @param  Builder<Promotion>  $query
     */
    public function scopeShowable(Builder $query): void
    {
        $query->where('is_active', true)->where('is_public', true)
            ->where(fn (Builder $q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', now()->toDateString()));
    }
}
