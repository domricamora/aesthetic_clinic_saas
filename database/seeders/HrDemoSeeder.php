<?php

namespace Database\Seeders;

use App\Models\Approval;
use App\Models\Attendance;
use App\Models\Branch;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\Organization;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * The staff roll (plan.md 28): the people who sign in, plus the ones who do
 * not, with a month of clock-ins and a couple of leave requests so payroll
 * has something to work from.
 */
class HrDemoSeeder extends Seeder
{
    /**
     * The fictional roster. New people go at the end: the employee number
     * comes from the position in this list.
     *
     * email, name, position, department, salary, allowance, hired, branch
     *
     * @var array<int, array<int, mixed>>
     */
    private const STAFF = [
        ['admin@aestheticclinic.test', 'Clara Villanueva', 'HR & Operations Lead', 'HR', 45000, 2500, '2024-03-01', 'makati'],
        ['owner@aestheticclinic.test', 'Isabel Montenegro', 'Owner', 'Management', 120000, 10000, '2018-01-15', 'makati'],
        ['reception@aestheticclinic.test', 'Joanna Dizon', 'Receptionist', 'Front Desk', 20000, 1000, '2023-06-01', 'cebu'],
        [null, 'Paolo Garcia', 'Registered Nurse', 'Clinic', 34000, 1500, '2022-02-14', 'bgc'],
        [null, 'Bea Salvador', 'Registered Nurse / Branch Manager', 'Clinic', 42000, 2500, '2021-05-03', 'cebu'],
        [null, 'Carla Mendoza', 'Medical Aesthetician', 'Clinic', 30000, 1200, '2022-08-01', 'cebu'],
        [null, 'Trina Bautista', 'Senior Facialist', 'Clinic', 26000, 1200, '2021-09-15', 'cebu'],
        [null, 'Lia Fernandez', 'Junior Facialist', 'Clinic', 20000, 800, '2024-01-08', 'cebu'],
        [null, 'Rica Aquino', 'Junior Facialist', 'Clinic', 20000, 800, '2024-06-03', 'makati'],
        [null, 'Kim Lopez', 'Registered Nurse', 'Clinic', 32000, 1500, '2025-11-03', 'alabang'],
        [null, 'Dana Ramos', 'Senior Facialist', 'Clinic', 26000, 1200, '2025-11-03', 'alabang'],
        [null, 'Nina Cruz', 'Facialist', 'Clinic', 22000, 1000, '2023-02-01', 'bgc'],
        [null, 'Grace Tan', 'Facialist', 'Clinic', 22000, 1000, '2023-02-01', 'makati'],
        [null, 'Dr. Maya Reyes', 'Medical Director, Dermatologist', 'Clinic', 150000, 8000, '2019-03-04', 'makati'],
        [null, 'Dr. Adrian Lim', 'Aesthetic Physician', 'Clinic', 110000, 5000, '2021-07-12', 'bgc'],
        [null, 'Dr. Sofia Navarro', 'Aesthetic Physician', 'Clinic', 110000, 5000, '2022-01-10', 'cebu'],
    ];

    /** Everyone who treats clients, doctors included (plan.md §28). */
    private const CLINICIANS = [
        'Bea Salvador',
        'Paolo Garcia',
        'Kim Lopez',
        'Carla Mendoza',
        'Trina Bautista',
        'Dana Ramos',
        'Lia Fernandez',
        'Rica Aquino',
        'Nina Cruz',
        'Grace Tan',
        'Dr. Maya Reyes',
        'Dr. Adrian Lim',
        'Dr. Sofia Navarro',
    ];

    /** @var array<string, string> */
    private const CREDENTIALS = [
        'Bea Salvador' => 'RN',
        'Paolo Garcia' => 'RN',
        'Kim Lopez' => 'RN',
        'Dr. Maya Reyes' => 'MD, FPDS',
        'Dr. Adrian Lim' => 'MD',
        'Dr. Sofia Navarro' => 'MD',
    ];

    /** @var array<string, string> */
    private const PHOTOS = [
        'Dr. Maya Reyes' => '/media/photos/site/doctor-1.jpg',
        'Dr. Adrian Lim' => '/media/photos/site/doctor-3.jpg',
        'Dr. Sofia Navarro' => '/media/photos/site/doctor-2.jpg',
    ];

    public function run(): void
    {
        $credentials = self::CREDENTIALS;
        $organization = Organization::where('slug', config('clinic.organization'))->firstOrFail();
        $branches = Branch::pluck('id', 'slug');
        $reviewer = User::where('organization_id', $organization->id)->orderBy('id')->first();

        foreach (self::STAFF as $index => [$email, $name, $position, $department, $salary, $allowance, $hired, $at]) {
            $employee = Employee::updateOrCreate(
                ['organization_id' => $organization->id, 'employee_no' => 'EMP-'.str_pad((string) ($index + 1), 4, '0', STR_PAD_LEFT)],
                [
                    'user_id' => $email ? User::where('email', $email)->value('id') : null,
                    'branch_id' => $branches[$at] ?? $branches['cebu'],
                    'name' => $name,
                    'position' => $position,
                    'department' => $department,
                    'hire_date' => $hired,
                    'employment_type' => $index === 3 ? 'probationary' : 'regular',
                    'pay_schedule' => 'monthly',
                    'base_salary' => $salary,
                    'monthly_allowance' => $allowance,
                    'status' => 'active',
                    'practitioner' => in_array($name, self::CLINICIANS, true),
                    'credentials' => in_array($name, self::CLINICIANS, true)
                        ? ($credentials[$name] ?? null)
                        : null,
                    'focus' => match ($name) {
                        default => null,
                    },
                ] + (isset(self::PHOTOS[$name]) ? ['photo' => self::PHOTOS[$name]] : [])
            );

            // Made-up clock-ins for tests and the demo. A later deploy leaves
            // existing staff alone, so kiosk punches are never overwritten.
            if (app()->runningUnitTests() || (config('clinic.demo') && $employee->wasRecentlyCreated)) {
                $this->clockIn($employee, 18);
            }
        }

        // A clinic puts its clinicians on the website and keeps the rest behind
        // the counter, so the public roster is a decision somebody made rather
        // than the whole staff roll. Ticked here, after the roll exists.
        //
        // The default is the safe one: an employee added later is not published
        // until an administrator says so, because a name and a photograph going
        // live by accident is not a mistake anybody wants to find out about
        // from a customer.
        Employee::whereIn('name', self::CLINICIANS)->update(['show_on_site' => true]);

        // Dated from today, so the demo files them once, not on every deploy.
        if (! app()->runningUnitTests() && (! config('clinic.demo') || LeaveRequest::where('organization_id', $organization->id)->exists())) {
            return;
        }

        $nurse = Employee::where('name', 'Paolo Garcia')->firstOrFail();
        $therapist = Employee::where('name', 'Nina Cruz')->firstOrFail();

        LeaveRequest::updateOrCreate(
            ['employee_id' => $nurse->id, 'from_date' => now()->subDays(6)->toDateString()],
            [
                'organization_id' => $organization->id,
                'to_date' => now()->subDays(5)->toDateString(),
                'type' => 'sick',
                'days' => 2,
                'reason' => 'Fever, advised to rest.',
                'status' => 'approved',
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now()->subDays(7),
            ]
        );

        $trip = LeaveRequest::updateOrCreate(
            ['employee_id' => $therapist->id, 'from_date' => now()->addDays(9)->toDateString()],
            [
                'organization_id' => $organization->id,
                'to_date' => now()->addDays(12)->toDateString(),
                'type' => 'annual',
                'days' => 4,
                'reason' => 'Family trip.',
                'status' => 'pending',
            ]
        );

        // Filed the way the office files it: the leave and its approval together.
        Approval::firstOrCreate(
            ['type' => 'leave', 'subject_type' => LeaveRequest::class, 'subject_id' => $trip->id],
            ['organization_id' => $organization->id, 'summary' => $trip->summary(), 'requested_by' => $therapist->user_id ?? $reviewer->id],
        );
    }

    /** A run of ordinary days, with the odd hour past eight. */
    private function clockIn(Employee $employee, int $days): void
    {
        $cursor = CarbonImmutable::today()->subDays($days);
        $overtime = 0;

        while ($cursor->lessThan(CarbonImmutable::today())) {
            if (! $cursor->isWeekend()) {
                $in = '09:'.str_pad((string) mt_rand(0, 20), 2, '0', STR_PAD_LEFT);
                $late = $overtime % 5 === 0;
                $out = $late ? '19:00' : '18:00';
                // Nine hours at the clinic is eight of work after the lunch hour.
                $minutes = (strtotime($out) - strtotime($in)) / 60 - 60;

                Attendance::updateOrCreate(
                    ['employee_id' => $employee->id, 'work_date' => $cursor->toDateString()],
                    [
                        'organization_id' => $employee->organization_id,
                        'time_in' => $in,
                        'time_out' => $out,
                        'minutes' => (int) $minutes,
                        'break_minutes' => 60,
                        'overtime_minutes' => (int) max(0, $minutes - 480),
                    ]
                );

                $overtime++;
            }

            $cursor = $cursor->addDay();
        }
    }
}
