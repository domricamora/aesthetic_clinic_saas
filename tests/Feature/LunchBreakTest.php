<?php

use App\Actions\Hr\ClockPunch;
use App\Models\Approval;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\PayrollRun;
use App\Models\PayrollSetting;
use App\Models\User;
use App\Models\WorkSchedule;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\DB;

// The unpaid lunch break inside every working day (owner, 2026-11-16): nobody
// punches out for lunch, the hour comes off the day and out of overtime.

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

function lunchOwner(): User
{
    return User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
}

function lunchPerson(): Employee
{
    return Employee::create([
        'employee_no' => 'EMP-L'.Employee::count(),
        'name' => 'Lunch Test',
        'position' => 'Aesthetician',
        'department' => 'Clinic',
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'hire_date' => '2024-01-15',
        'employment_type' => 'regular',
        'pay_schedule' => 'monthly',
        'base_salary' => 30000,
        'monthly_allowance' => 0,
        'status' => 'active',
    ]);
}

/** Punches at each "HH:MM" of the day, the way the kiosk does. */
function lunchDay(Employee $person, string $day, string ...$times): Attendance
{
    foreach ($times as $time) {
        test()->travelTo(CarbonImmutable::parse("{$day} {$time}"));
        $attendance = app(ClockPunch::class)($person, $day);
    }

    return $attendance->fresh();
}

it('takes the hour off a full day, with no punch for lunch', function () {
    $person = lunchPerson();
    $day = '2026-11-02';
    WorkSchedule::create(['employee_id' => $person->id, 'work_date' => $day, 'starts_at' => '10:00', 'ends_at' => '19:00']);

    $record = lunchDay($person, $day, '10:00', '19:00');

    expect($record->minutes)->toBe(480)
        ->and($record->break_minutes)->toBe(60)
        ->and($record->overtime_minutes)->toBe(0);
});

it('counts overtime only past eight hours of work, break left out', function () {
    $person = lunchPerson();

    // No shift planned: eight hours of work is nine at the clinic.
    expect(lunchDay($person, '2026-11-03', '09:00', '18:00')->overtime_minutes)->toBe(0)
        ->and(lunchDay($person, '2026-11-04', '09:00', '19:00')->overtime_minutes)->toBe(60);
});

it('never takes the break twice when someone still punches for lunch', function () {
    $record = lunchDay(lunchPerson(), '2026-11-05', '09:00', '12:00', '13:00', '18:00');

    expect($record->time_in)->toStartWith('09:00')
        ->and($record->time_out)->toStartWith('18:00')
        ->and($record->minutes)->toBe(480)
        ->and($record->break_minutes)->toBe(60);
});

it('keeps every minute of a half day', function () {
    $person = lunchPerson();

    expect(lunchDay($person, '2026-11-06', '09:00', '13:00')->break_minutes)->toBe(0)
        ->and(lunchDay($person, '2026-11-09', '09:00', '13:30')->minutes)->toBe(240)
        ->and(lunchDay($person, '2026-11-10', '09:00', '10:30')->minutes)->toBe(90);
});

it('follows the break set in payroll settings', function () {
    $this->actingAs(lunchOwner());
    $settings = PayrollSetting::current();
    PayrollSetting::updateOrCreate(['organization_id' => lunchOwner()->organization_id], ['break_minutes' => 30] + collect($settings->getAttributes())
        ->only(['sss_rate', 'sss_ceiling', 'sss_max', 'philhealth_rate', 'philhealth_ceiling', 'philhealth_max', 'pagibig_rate', 'pagibig_ceiling', 'pagibig_max'])->all());

    expect(lunchDay(lunchPerson(), '2026-11-11', '09:00', '18:00')->minutes)->toBe(510);
});

it('counts nothing for a clock out earlier than the clock in', function () {
    // A forgotten clock out: the next day's punch at the kiosk closes the day before.
    $person = lunchPerson();
    $this->travelTo(CarbonImmutable::parse('2026-10-31 15:44'));
    app(ClockPunch::class)($person, '2026-10-31');
    $this->travelTo(CarbonImmutable::parse('2026-11-01 12:08'));
    $record = app(ClockPunch::class)($person, '2026-10-31');

    expect($record->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 0, 'break_minutes' => 0, 'overtime_minutes' => 0]);

    // And the rows the first recount had counted as a 19 hour night are put back.
    DB::table('attendances')->where('id', $record->id)->update(['minutes' => 1164, 'break_minutes' => 60, 'overtime_minutes' => 684]);
    (require database_path('migrations/2026_11_16_120000_uncount_backwards_clock_outs.php'))->up();
    expect($record->fresh()->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 0, 'break_minutes' => 0, 'overtime_minutes' => 0]);
});

it('plans shifts as work after the break', function () {
    $person = lunchPerson();
    $full = WorkSchedule::create(['employee_id' => $person->id, 'work_date' => '2026-11-16', 'starts_at' => '10:00', 'ends_at' => '19:00']);
    $half = WorkSchedule::create(['employee_id' => $person->id, 'work_date' => '2026-11-17', 'starts_at' => '13:00', 'ends_at' => '17:00']);

    expect($full->minutes())->toBe(480)->and($half->minutes())->toBe(240);

    $this->actingAs(lunchOwner())->get('/admin/hr/schedule?week=2026-11-16')->assertInertia(fn ($p) => $p
        ->where('break_minutes', 60)
        ->where("grid.{$person->id}|2026-11-16.minutes", 480));
});

it('takes the break off the days already on the time record', function () {
    $person = lunchPerson();
    $org = $person->organization_id;
    WorkSchedule::create(['employee_id' => $person->id, 'work_date' => '2026-10-05', 'starts_at' => '10:00', 'ends_at' => '19:00']);

    // Rows as the clock wrote them before the break: in to out, lunch included.
    $rows = [
        '2026-10-05' => ['10:00', '19:00', 540, 0],   // on shift
        '2026-10-06' => ['09:00', '19:00', 600, 120], // no shift: two hours "over" eight, one was lunch
        '2026-10-07' => ['09:00', '12:00', 180, 0],   // half day
        '2026-10-08' => ['09:00', null, 0, 0],        // still in
        '2026-10-09' => ['15:44', '12:08', 0, 0],     // forgotten clock out
    ];
    foreach ($rows as $date => [$in, $out, $minutes, $overtime]) {
        DB::table('attendances')->insert(['organization_id' => $org, 'employee_id' => $person->id, 'work_date' => $date,
            'time_in' => $in, 'time_out' => $out, 'minutes' => $minutes, 'overtime_minutes' => $overtime, 'created_at' => now(), 'updated_at' => now()]);
    }

    $migration = require database_path('migrations/2026_11_16_100000_add_lunch_break.php');
    $migration->recount(true);

    $day = fn (string $date) => Attendance::where('employee_id', $person->id)->whereDate('work_date', $date)->sole();
    expect($day('2026-10-05')->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 480, 'break_minutes' => 60, 'overtime_minutes' => 0])
        ->and($day('2026-10-06')->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 540, 'break_minutes' => 60, 'overtime_minutes' => 60])
        ->and($day('2026-10-07')->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 180, 'break_minutes' => 0, 'overtime_minutes' => 0])
        ->and($day('2026-10-08')->minutes)->toBe(0)
        ->and($day('2026-10-09')->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 0, 'break_minutes' => 0, 'overtime_minutes' => 0]);

    // Running it again changes nothing; going back restores the old figures.
    $migration->recount(true);
    expect($day('2026-10-06')->minutes)->toBe(540);
    $migration->recount(false);
    expect($day('2026-10-06')->only(['minutes', 'break_minutes', 'overtime_minutes']))->toBe(['minutes' => 600, 'break_minutes' => 0, 'overtime_minutes' => 120]);
});

it('pays the next payroll run on the overtime left after the unpaid break', function () {
    $person = lunchPerson();
    // Ten hours at the clinic with no shift planned: one hour of overtime, not two.
    lunchDay($person, '2026-09-07', '09:00', '19:00');
    lunchDay($person, '2026-09-08', '09:00', '18:00');
    $this->travelBack();

    $this->actingAs(lunchOwner())->post('/admin/payroll', [
        'label' => 'September with lunch',
        'period_start' => '2026-09-01',
        'period_end' => '2026-09-30',
        'paid_on' => '2026-09-30',
    ])->assertSessionHasNoErrors();

    $slip = PayrollRun::where('label', 'September with lunch')->firstOrFail()->payslips()->where('employee_id', $person->id)->sole();
    expect($slip->overtime_minutes)->toBe(60)
        ->and((float) $slip->overtime)->toBe(round(1 * $person->hourlyRate() * 1.25, 2));
});

it('tells the kiosk and the time record about the break', function () {
    $this->get('/kiosk/cebu')->assertInertia(fn ($p) => $p->where('break_minutes', 60));

    $person = lunchPerson();
    lunchDay($person, today()->toDateString(), '09:00', '18:00');
    $this->travelBack();

    $this->actingAs(lunchOwner())->get('/admin/hr/attendance?date='.today()->toDateString())->assertInertia(fn ($p) => $p
        ->where('break_minutes', 60)
        ->where('rows', fn ($rows) => collect($rows)->firstWhere('id', $person->id)['break_minutes'] === 60
            && collect($rows)->firstWhere('id', $person->id)['hours'] == 8));
});

it('brings Time off and Approvals into line', function () {
    $this->actingAs(lunchOwner());
    $person = lunchPerson();
    $leave = fn (string $status, string $from) => LeaveRequest::create(['employee_id' => $person->id, 'type' => 'annual',
        'from_date' => $from, 'to_date' => $from, 'days' => 1, 'status' => $status]);

    // Pending on Time off, missing from Approvals.
    $orphan = $leave('pending', '2026-12-01');
    // Decided on Time off, still waiting in Approvals.
    $decided = $leave('approved', '2026-12-02');
    $stale = Approval::ask('leave', 'stale', lunchOwner(), $decided);

    $migration = require database_path('migrations/2026_11_16_110000_reconcile_leave_with_approvals.php');
    $migration->reconcile();
    $migration->reconcile();

    $asked = Approval::where('type', 'leave')->where('subject_id', $orphan->id)->sole();
    expect($asked->status)->toBe('pending')
        ->and($asked->requested_by)->toBeNull()
        ->and($asked->summary)->toBe('Lunch Test: Annual leave, 2026-12-01 to 2026-12-01 (1 days)')
        ->and($stale->fresh()->status)->toBe('approved');

    // And the owner decides it from either screen.
    $this->actingAs(lunchOwner())->get('/admin/approvals')->assertInertia(fn ($p) => $p
        ->where('pending', fn ($rows) => collect($rows)->firstWhere('id', $asked->id)['can_decide'] === true));
    $this->patch("/admin/hr/leave/{$orphan->id}", ['status' => 'approved'])->assertSessionHasNoErrors();
    expect($orphan->fresh()->status)->toBe('approved')->and($asked->fresh()->status)->toBe('approved');
});

it('refuses a payroll run name already used, with a message instead of a 500', function () {
    $run = fn () => $this->actingAs(lunchOwner())->post('/admin/payroll', [
        'label' => 'Payroll November 2026', 'period_start' => '2026-11-01', 'period_end' => '2026-11-10', 'paid_on' => '2026-11-16',
    ]);

    $run()->assertSessionHasNoErrors();
    $run()->assertSessionHasErrors(['label' => 'There is already a payroll run called "Payroll November 2026". Give this one its own name, for example with the dates it covers.']);
    expect(PayrollRun::where('label', 'Payroll November 2026')->count())->toBe(1);
});
