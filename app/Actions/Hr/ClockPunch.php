<?php

namespace App\Actions\Hr;

use App\Models\Attendance;
use App\Models\Employee;
use App\Models\WorkSchedule;

/**
 * One punch of the time clock: the first of the day clocks in, the next
 * clocks out. Shared by the office button and the branch kiosk, so a day's
 * hours and overtime are worked out the same way wherever someone punched.
 * Nobody punches for lunch: the break comes off the day on its own.
 */
class ClockPunch
{
    /** A day with no schedule counts overtime past eight hours of work. */
    public const STANDARD_MINUTES = 480;

    public function __invoke(Employee $employee, string $day, string $source = 'office', ?string $photo = null): Attendance
    {
        $now = now()->format('H:i');
        $attendance = Attendance::firstOrNew(['employee_id' => $employee->id, 'work_date' => $day]);
        $clockingIn = $attendance->time_in === null;

        $attendance->fill([
            'time_in' => $attendance->time_in ?? $now,
            'time_out' => $clockingIn ? null : $now,
        ]);
        if ($clockingIn) {
            $attendance->fill(['source' => $source, 'photo_in' => $photo]);
        }

        $span = $attendance->time_in && $attendance->time_out ? self::span($attendance->time_in, $attendance->time_out) : 0;
        $break = TimeRecord::breakLength();
        $attendance->break_minutes = TimeRecord::breakWithin($span, $break);
        $attendance->minutes = $span - $attendance->break_minutes;

        $planned = WorkSchedule::where('employee_id', $employee->id)->whereDate('work_date', $day)->first()?->minutes($break);
        $attendance->overtime_minutes = (int) max(0, $attendance->minutes - ($planned ?: self::STANDARD_MINUTES));
        $attendance->save();

        return $attendance;
    }

    /**
     * Minutes from in to out. An out earlier than the in counts nothing: it is
     * almost always a forgotten clock out, the next morning's punch taken as
     * the night's end, and HR sees it as an exception rather than a 20 hour day.
     */
    private static function span(string $in, string $out): int
    {
        return max(0, intdiv((int) strtotime($out) - (int) strtotime($in), 60));
    }
}
