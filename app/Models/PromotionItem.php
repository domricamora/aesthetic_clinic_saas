<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One line of a promotion: a package, a service (sessions) or a product (units). */
class PromotionItem extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    /** @return BelongsTo<Promotion, $this> */
    public function promotion(): BelongsTo
    {
        return $this->belongsTo(Promotion::class);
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
        return (string) match ($this->kind) {
            'package' => $this->package?->name,
            'service' => $this->treatment?->name,
            default => $this->product?->name,
        };
    }

    public function unitPrice(): float
    {
        return (float) match ($this->kind) {
            'package' => $this->package?->price,
            'service' => $this->treatment?->price,
            default => $this->product?->price,
        };
    }

    public function label(): string
    {
        return match ($this->kind) {
            'service' => sprintf('%d %s %s', $this->quantity, $this->quantity === 1 ? 'session' : 'sessions', $this->name()),
            default => ($this->quantity > 1 ? $this->quantity.' x ' : '').$this->name(),
        };
    }
}
