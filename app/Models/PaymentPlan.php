<?php

namespace App\Models;

use App\Models\Concerns\BelongsToOrganization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A deferred or installment plan on one sale. The money itself is ordinary
 * payments on the sale; the installments only say when it is due. What each
 * installment has received is worked out from the sale's payments, oldest
 * installment first (syncPaid), so it can never disagree with the till.
 */
class PaymentPlan extends Model
{
    use BelongsToOrganization;

    public const TYPES = ['deferred' => 'Pay later', 'installment' => 'Installments'];

    public const FREQUENCIES = ['weekly' => 'Weekly', 'biweekly' => 'Every 2 weeks', 'monthly' => 'Monthly'];

    public const STATUSES = ['active' => 'Active', 'completed' => 'Paid off', 'cancelled' => 'Cancelled'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['down_payment' => 'float', 'financed' => 'float', 'installments' => 'integer'];
    }

    /** @return BelongsTo<Sale, $this> */
    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    /** @return BelongsTo<Client, $this> */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /** @return HasMany<PlanInstallment, $this> */
    public function schedule(): HasMany
    {
        return $this->hasMany(PlanInstallment::class)->orderBy('sequence');
    }

    /**
     * Equal installments, the last one taking the rounding, due every period
     * from the first due date.
     *
     * @return list<array{sequence: int, due_on: string, amount: float}>
     */
    public static function split(float $financed, int $count, string $frequency, CarbonImmutable $first): array
    {
        $each = floor($financed / $count * 100) / 100;
        $rows = [];

        for ($i = 0; $i < $count; $i++) {
            $due = match ($frequency) {
                'weekly' => $first->addWeeks($i),
                'biweekly' => $first->addWeeks($i * 2),
                default => $first->addMonthsNoOverflow($i),
            };
            $rows[] = [
                'sequence' => $i + 1,
                'due_on' => $due->toDateString(),
                'amount' => $i === $count - 1 ? round($financed - $each * ($count - 1), 2) : $each,
            ];
        }

        return $rows;
    }

    /** Spreads what has been paid beyond the down payment over the installments, oldest first. */
    public function syncPaid(): void
    {
        $sale = $this->sale()->first();
        $left = max(0, round((float) $sale->amount_paid - $this->down_payment, 2));

        foreach ($this->schedule()->get() as $installment) {
            $paid = min($left, (float) $installment->amount);
            $left = round($left - $paid, 2);
            $installment->update([
                'paid' => $paid,
                'paid_at' => $paid + 0.001 >= $installment->amount ? ($installment->paid_at ?? now()) : null,
            ]);
        }

        if ($this->status !== 'cancelled') {
            $this->update(['status' => $sale->isSettled() ? 'completed' : 'active']);
        }
    }
}
