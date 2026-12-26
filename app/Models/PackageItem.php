<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of a package: a product (units) or a service (sessions). */
class PackageItem extends Model
{
    protected $guarded = ['id'];

    protected $touches = ['package'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    /** @return BelongsTo<Package, $this> */
    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    /** @return BelongsTo<Treatment, $this> */
    public function treatment(): BelongsTo
    {
        return $this->belongsTo(Treatment::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function name(): string
    {
        return $this->kind === 'service' ? (string) $this->treatment?->name : (string) $this->product?->name;
    }

    public function unitPrice(): float
    {
        return (float) ($this->kind === 'service' ? $this->treatment?->price : $this->product?->price);
    }

    public function unitCost(): float
    {
        return $this->kind === 'service' ? (float) $this->treatment?->recipeCost() : (float) $this->product?->cost;
    }

    /** "6 sessions Platinum Drip", "1 x Sunscreen" */
    public function label(): string
    {
        return $this->kind === 'service'
            ? sprintf('%d %s %s', $this->quantity, $this->quantity === 1 ? 'session' : 'sessions', $this->name())
            : sprintf('%d x %s', $this->quantity, $this->name());
    }
}
