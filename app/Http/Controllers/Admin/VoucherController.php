<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Employee;
use App\Models\Organization;
use App\Models\StaffVoucher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Staff commission vouchers: given here or when a session is used, paid with the next pay run. */
class VoucherController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(array_keys(StaffVoucher::STATUSES))],
            'employee' => ['nullable', 'integer'],
        ]);

        $vouchers = StaffVoucher::with(['employee:id,name,position', 'user:id,name', 'session.clientSession:id,name,client_id', 'session.clientSession.client:id,first_name,last_name'])
            ->when($filters['status'] ?? null, fn (Builder $q, string $s) => $q->where('status', $s))
            ->when($filters['employee'] ?? null, fn (Builder $q, int $e) => $q->where('employee_id', $e))
            ->latest('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (StaffVoucher $v) => [
                'id' => $v->id,
                'employee' => $v->employee?->name,
                'position' => $v->employee?->position,
                'kind' => $v->kind,
                'rate' => $v->rate,
                'basis' => $v->basis,
                'amount' => $v->amount,
                'reason' => $v->reason,
                'session' => $v->session?->clientSession ? $v->session->clientSession->name.' for '.$v->session->clientSession->client?->fullName() : null,
                'status' => $v->status,
                'by' => $v->user?->name,
                'date' => $v->created_at?->toIso8601String(),
            ]);

        return Inertia::render('admin/payroll/vouchers', [
            'vouchers' => $vouchers,
            'filters' => ['status' => $filters['status'] ?? '', 'employee' => $filters['employee'] ?? ''],
            'statuses' => StaffVoucher::STATUSES,
            'employees' => Employee::active()->orderBy('name')->get(['id', 'name', 'position']),
            'open' => round((float) StaffVoucher::where('status', 'open')->sum('amount'), 2),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'employee_id' => ['required', 'integer', Rule::exists('employees', 'id')->where('organization_id', Organization::current()?->id)],
            'kind' => ['required', Rule::in(array_keys(StaffVoucher::KINDS))],
            'rate' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'basis' => ['nullable', 'required_if:kind,percent', 'numeric', 'gt:0', 'max:10000000'],
            'reason' => ['required', 'string', 'max:160'],
        ], ['basis.required_if' => 'A percent needs the amount it is of.', 'rate.gt' => 'Enter the amount or the percent.']);

        if ($data['kind'] === 'percent' && $data['rate'] > 100) {
            return back()->withErrors(['rate' => 'A percent is at most 100.']);
        }

        $voucher = StaffVoucher::create($data + [
            'amount' => StaffVoucher::amountFor($data['kind'], (float) $data['rate'], isset($data['basis']) ? (float) $data['basis'] : null),
            'status' => 'open',
            'user_id' => $request->user()->id,
        ]);
        AuditLog::record('payroll.voucher', sprintf('Gave %s a commission voucher of %s: %s', $voucher->employee->name, number_format($voucher->amount, 2), $voucher->reason), $voucher);

        return back()->with('success', 'Voucher of '.number_format($voucher->amount, 2).' saved for the next pay run.');
    }

    public function void(StaffVoucher $voucher): RedirectResponse
    {
        abort_if($voucher->status !== 'open', 422, 'Only a voucher not yet in a pay run can be cancelled.');
        $voucher->update(['status' => 'void']);
        AuditLog::record('payroll.voucher.void', "Cancelled a commission voucher for {$voucher->employee?->name}", $voucher);

        return back()->with('success', 'Voucher cancelled.');
    }
}
