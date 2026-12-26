<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// An unpaid one hour lunch break inside every working day, so nobody punches
// out and back in at the kiosk for lunch. The days already on the time record
// get the same break taken off, and their overtime is worked out again.
return new class extends Migration
{
    /** A half day is worked straight through; the break only comes out of a longer day. */
    private const BREAK_AFTER = 240;

    /** A day with no shift planned counts overtime past eight hours of work. */
    private const STANDARD = 480;

    public function up(): void
    {
        Schema::table('payroll_settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('break_minutes')->default(60);
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->unsignedSmallInteger('break_minutes')->default(0)->after('minutes');
        });

        $this->recount(true);
    }

    public function down(): void
    {
        $this->recount(false);

        Schema::table('attendances', fn (Blueprint $table) => $table->dropColumn('break_minutes'));
        Schema::table('payroll_settings', fn (Blueprint $table) => $table->dropColumn('break_minutes'));
    }

    /**
     * Every finished day worked out again, with the break or (going back)
     * without it. The arithmetic is copied here rather than calling the clock,
     * so a later change to the clock cannot change what this migration did.
     */
    public function recount(bool $withBreak): void
    {
        $breaks = DB::table('payroll_settings')->pluck('break_minutes', 'organization_id');

        $days = DB::table('attendances as a')
            ->leftJoin('work_schedules as s', fn ($join) => $join->on('s.employee_id', '=', 'a.employee_id')->on('s.work_date', '=', 'a.work_date'))
            ->whereNotNull('a.time_in')
            ->whereNotNull('a.time_out')
            ->orderBy('a.id')
            ->get(['a.id', 'a.organization_id', 'a.time_in', 'a.time_out', 's.starts_at', 's.ends_at', 's.is_rest_day']);

        foreach ($days as $day) {
            $break = $withBreak ? (int) ($breaks[$day->organization_id] ?? 60) : 0;

            // An out earlier than the in (a forgotten clock out) counts nothing, as the clock has it.
            $span = max(0, intdiv((int) strtotime($day->time_out) - (int) strtotime($day->time_in), 60));
            $taken = $this->breakWithin($span, $break);

            $planned = 0;
            if ($day->starts_at && $day->ends_at && ! $day->is_rest_day) {
                $start = (int) strtotime($day->starts_at);
                $end = (int) strtotime($day->ends_at);
                $shift = intdiv(($end <= $start ? $end + 86400 : $end) - $start, 60);
                $planned = $shift - $this->breakWithin($shift, $break);
            }

            DB::table('attendances')->where('id', $day->id)->update([
                'minutes' => $span - $taken,
                'break_minutes' => $taken,
                'overtime_minutes' => max(0, $span - $taken - ($planned ?: self::STANDARD)),
            ]);
        }
    }

    private function breakWithin(int $span, int $break): int
    {
        return min($break, max(0, $span - self::BREAK_AFTER));
    }
};
