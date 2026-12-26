<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** One prepaid session used: who gave it, where, and the recipe it took off the shelf. */
class SessionRedemption extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'cost' => 'float', 'stock_shortfall' => 'array', 'redeemed_at' => 'datetime'];
    }

    /** @return BelongsTo<ClientSession, $this> */
    public function clientSession(): BelongsTo
    {
        return $this->belongsTo(ClientSession::class);
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Employee, $this> the attending staff member */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    /** @return HasMany<StaffVoucher, $this> */
    public function vouchers(): HasMany
    {
        return $this->hasMany(StaffVoucher::class);
    }

    /** @return BelongsTo<Specialist, $this> */
    public function specialist(): BelongsTo
    {
        return $this->belongsTo(Specialist::class);
    }
}
