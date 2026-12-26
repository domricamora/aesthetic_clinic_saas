<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A package: products and/or service sessions sold together at one price
 * (owner, 2026-10-27). Products leave the shelf when it is sold; the sessions
 * go on the client's profile and each one used takes its service's recipe.
 */
class Package extends Model
{
    use BelongsToOrganization;

    public const PAYMENT_OPTIONS = [
        'none' => 'Paid in full',
        'deferred' => 'Pay later',
        'installment' => 'Installments',
        'both' => 'Pay later or installments',
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'image' => AssetUrl::class,
            'details' => 'array',
            'price' => 'float',
            'compare_at_price' => 'float',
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

    /** @return HasMany<PackageItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(PackageItem::class);
    }

    /** @return BelongsToMany<Specialist, $this> nobody named = anyone at the branch */
    public function specialists(): BelongsToMany
    {
        return $this->belongsToMany(Specialist::class);
    }

    /** @return BelongsTo<TreatmentCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(TreatmentCategory::class, 'treatment_category_id');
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

    /** What the contents cost bought one by one, at today's list prices. */
    public function value(): float
    {
        return round((float) $this->items->sum(fn (PackageItem $i) => $i->unitPrice() * $i->quantity), 2);
    }

    /** What the contents cost the clinic: products, and one recipe per session. */
    public function cost(): float
    {
        return round((float) $this->items->sum(fn (PackageItem $i) => $i->unitCost() * $i->quantity), 2);
    }

    /** What the website and the catalogue compare the price with. */
    public function regularPrice(): ?float
    {
        $regular = $this->compare_at_price ?: $this->value();

        return $regular > $this->price ? $regular : null;
    }

    public function isSellable(): bool
    {
        return $this->is_active && $this->price > 0 && $this->items->isNotEmpty();
    }
}
