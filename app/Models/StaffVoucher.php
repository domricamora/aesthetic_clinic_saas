<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A commission voucher for a member of staff (owner, 2026-10-27): a fixed
 * amount, or a percent of a session's or sale's value. Open vouchers are
 * paid in the commission line of the next pay run (CalculatePayslip) and
 * marked paid when that run is paid.
 */
class StaffVoucher extends Model
{
    use BelongsToOrganization;

    public const KINDS = ['fixed' => 'Fixed amount', 'percent' => 'Percent'];

    public const STATUSES = ['open' => 'To be paid', 'scheduled' => 'In a pay run', 'paid' => 'Paid', 'void' => 'Cancelled'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['rate' => 'float', 'basis' => 'float', 'amount' => 'float'];
    }

    /** What a voucher pays: the pesos, or the percent of its basis. */
    public static function amountFor(string $kind, float $rate, ?float $basis): float
    {
        return round($kind === 'percent' ? (float) $basis * min(max($rate, 0), 100) / 100 : max($rate, 0), 2);
    }

    /** @return BelongsTo<Employee, $this> */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    /** @return BelongsTo<SessionRedemption, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(SessionRedemption::class, 'session_redemption_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
