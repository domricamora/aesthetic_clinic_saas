<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One due date on a payment plan.
 *
 * @property CarbonImmutable $due_on
 */
class PlanInstallment extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['due_on' => 'date:Y-m-d', 'amount' => 'float', 'paid' => 'float', 'paid_at' => 'datetime', 'sequence' => 'integer'];
    }

    /** @return BelongsTo<PaymentPlan, $this> */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(PaymentPlan::class, 'payment_plan_id');
    }

    public function due(): float
    {
        return max(0, round($this->amount - $this->paid, 2));
    }

    /** paid | overdue | due (today or later) */
    public function state(): string
    {
        return match (true) {
            $this->due() <= 0 => 'paid',
            $this->due_on->endOfDay()->isPast() => 'overdue',
            default => 'due',
        };
    }
}
