<?php

namespace App\Models;

use App\Actions\Hr\TimeRecord;
use App\Models\Concerns\BelongsToOrganization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One person's planned shift on one day, or their rest day. An end time
 * earlier than the start is a night shift that ends the next morning.
 *
 * @property int $employee_id
 * @property int|null $branch_id
 * @property CarbonImmutable $work_date
 * @property string|null $starts_at "HH:MM:SS"
 * @property string|null $ends_at
 * @property bool $is_rest_day
 */
class WorkSchedule extends Model
{
    use BelongsToOrganization;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['work_date' => 'date:Y-m-d', 'is_rest_day' => 'boolean'];
    }

    /** Start to end of the shift, counting one that runs past midnight. */
    public function span(): int
    {
        if ($this->is_rest_day || ! $this->starts_at || ! $this->ends_at) {
            return 0;
        }
        $start = (int) strtotime($this->starts_at);
        $end = (int) strtotime($this->ends_at);

        return intdiv(($end <= $start ? $end + 86400 : $end) - $start, 60);
    }

    /** Planned working minutes: the shift less its unpaid lunch break. */
    public function minutes(?int $break = null): int
    {
        $span = $this->span();

        return $span - TimeRecord::breakWithin($span, $break);
    }

    /** @return BelongsTo<Employee, $this> */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }
}
