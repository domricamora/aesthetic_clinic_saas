<?php

use App\Models\Approval;
use App\Models\AuditLog;
use App\Models\Employee;
use App\Models\JournalEntry;
use App\Models\PayrollRun;
use App\Models\StaffVoucher;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

function payrollDeletionOwner(): User
{
    return User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
}

function payrollDeletionVoucher(Employee $employee): StaffVoucher
{
    return StaffVoucher::create([
        'organization_id' => payrollDeletionOwner()->organization_id,
        'employee_id' => $employee->id,
        'kind' => 'fixed',
        'rate' => 500,
        'amount' => 500,
        'reason' => 'Payroll deletion test',
        'status' => 'open',
    ]);
}

it('deletes a future draft run and reopens its scheduled vouchers', function () {
    $owner = payrollDeletionOwner();
    $employee = Employee::active()->firstOrFail();
    $voucher = payrollDeletionVoucher($employee);
    $from = now()->addMonths(2)->startOfMonth();
    $to = $from->copy()->endOfMonth();

    $this->actingAs($owner)->post('/admin/payroll', [
        'label' => 'Future payroll deletion test',
        'period_start' => $from->toDateString(),
        'period_end' => $to->toDateString(),
        'paid_on' => $to->toDateString(),
    ])->assertSessionHasNoErrors();

    $run = PayrollRun::where('label', 'Future payroll deletion test')->firstOrFail();
    $approval = Approval::where('subject_type', PayrollRun::class)->where('subject_id', $run->id)->sole();
    expect($voucher->refresh()->status)->toBe('scheduled');

    $reception = User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
    $this->actingAs($reception)->delete("/admin/payroll/runs/{$run->id}")->assertForbidden();

    $this->actingAs($owner)->delete("/admin/payroll/runs/{$run->id}")
        ->assertRedirect('/admin/payroll')
        ->assertSessionHasNoErrors();

    expect(PayrollRun::whereKey($run->id)->exists())->toBeFalse()
        ->and($run->payslips()->count())->toBe(0)
        ->and($voucher->refresh()->status)->toBe('open')
        ->and($voucher->payslip_id)->toBeNull()
        ->and($approval->refresh()->status)->toBe('rejected')
        ->and(AuditLog::where('action', 'payroll.delete')->where('subject_id', $run->id)->exists())->toBeTrue();
});

it('deletes a paid run while voiding its postings and keeping paid vouchers', function () {
    $owner = payrollDeletionOwner();
    $employee = Employee::active()->firstOrFail();
    $voucher = payrollDeletionVoucher($employee);

    $this->actingAs($owner)->post('/admin/payroll', [
        'label' => 'Paid payroll deletion test',
        'period_start' => now()->startOfMonth()->toDateString(),
        'period_end' => now()->endOfMonth()->toDateString(),
        'paid_on' => now()->endOfMonth()->toDateString(),
    ])->assertSessionHasNoErrors();

    $run = PayrollRun::where('label', 'Paid payroll deletion test')->firstOrFail();
    $approval = Approval::where('subject_type', PayrollRun::class)->where('subject_id', $run->id)->sole();
    $this->actingAs($owner)->post("/admin/payroll/runs/{$run->id}/approve")->assertRedirect();
    $this->actingAs($owner)->post("/admin/payroll/runs/{$run->id}/pay")->assertRedirect();
    $entries = JournalEntry::where('source_type', 'payroll')
        ->whereIn('source_id', [(string) $run->id, $run->id.'-paid'])
        ->get();

    expect($entries)->not->toBeEmpty()
        ->and($voucher->refresh()->status)->toBe('paid');

    $this->actingAs($owner)->delete("/admin/payroll/runs/{$run->id}")
        ->assertRedirect('/admin/payroll')
        ->assertSessionHasNoErrors();

    expect(PayrollRun::whereKey($run->id)->exists())->toBeFalse()
        ->and($entries->every(fn (JournalEntry $entry) => $entry->fresh()->isVoid()))->toBeTrue()
        ->and($voucher->refresh()->status)->toBe('paid')
        ->and($voucher->payslip_id)->toBeNull()
        ->and($approval->refresh()->status)->toBe('approved');
});
