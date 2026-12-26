<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PaymentPlan;
use App\Models\PlanInstallment;
use App\Support\BranchAccess;
use App\Support\ClientContact;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Who owes what, and when (owner, 2026-10-27): every deferred and installment
 * plan, overdue first. Payments are taken on the sale itself; this screen
 * only watches the schedule.
 */
class PaymentPlanController extends Controller
{
    public const VIEWS = [
        'overdue' => 'Overdue',
        'week' => 'Due in 7 days',
        'active' => 'All open',
        'completed' => 'Paid off',
        'cancelled' => 'Cancelled',
    ];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'view' => ['nullable', Rule::in(array_keys(self::VIEWS))],
            'q' => ['nullable', 'string', 'max:80'],
        ]);
        $view = $filters['view'] ?? 'active';
        $branch = BranchAccess::current($request);
        $today = now()->toDateString();
        $week = now()->addDays(7)->toDateString();
        $unpaid = fn (Builder $q) => $q->whereColumn('paid', '<', 'amount');

        $scope = fn (Builder $q) => $q
            ->when($branch, fn (Builder $q) => $q->where('branch_id', $branch))
            ->when($filters['q'] ?? null, fn (Builder $q, string $term) => $q->where(fn (Builder $q) => $q
                ->whereHas('sale', fn (Builder $s) => $s->where('reference', 'like', "%{$term}%")->orWhere('client_name', 'like', "%{$term}%"))
                ->orWhereHas('client', fn (Builder $c) => $c->whereRaw("concat(first_name, ' ', coalesce(last_name, '')) like ?", ["%{$term}%"]))));

        $plans = PaymentPlan::query()
            ->tap($scope)
            ->with(['sale:id,reference,total,amount_paid,client_name,status', 'client:id,first_name,last_name,phone', 'branch:id,name', 'schedule'])
            ->when($view === 'overdue', fn (Builder $q) => $q->where('status', 'active')->whereHas('schedule', fn (Builder $i) => $i->tap($unpaid)->where('due_on', '<', $today)))
            ->when($view === 'week', fn (Builder $q) => $q->where('status', 'active')->whereHas('schedule', fn (Builder $i) => $i->tap($unpaid)->whereBetween('due_on', [$today, $week])))
            ->when(in_array($view, ['active', 'completed', 'cancelled'], true), fn (Builder $q) => $q->where('status', $view))
            // Soonest unpaid installment first.
            ->orderBy(PlanInstallment::select('due_on')->whereColumn('payment_plan_id', 'payment_plans.id')->whereColumn('paid', '<', 'amount')->orderBy('due_on')->limit(1))
            ->paginate(30)
            ->withQueryString()
            ->through(function (PaymentPlan $p) use ($today) {
                $next = $p->schedule->first(fn (PlanInstallment $i) => $i->due() > 0);
                $overdue = $p->schedule->filter(fn (PlanInstallment $i) => $i->due() > 0 && $i->due_on->toDateString() < $today);

                return [
                    'id' => $p->id,
                    'sale_id' => $p->sale_id,
                    'reference' => $p->sale?->reference,
                    'client' => $p->client?->fullName() ?? $p->sale?->client_name ?? 'Client',
                    'client_id' => $p->client_id,
                    'phone' => ClientContact::phone($p->client?->phone),
                    'branch' => $p->branch?->name,
                    'type' => PaymentPlan::TYPES[$p->type],
                    'status' => $p->status,
                    'total' => (float) $p->sale?->total,
                    'paid' => (float) $p->sale?->amount_paid,
                    'balance' => $p->sale ? max(0, round($p->sale->total - $p->sale->amount_paid, 2)) : 0,
                    'installments' => $p->installments,
                    'paid_count' => $p->schedule->filter(fn (PlanInstallment $i) => $i->due() <= 0)->count(),
                    'next_due_on' => $next?->due_on->toDateString(),
                    'next_amount' => $next?->due(),
                    'overdue' => round((float) $overdue->sum(fn (PlanInstallment $i) => $i->due()), 2),
                    'days_late' => $overdue->isNotEmpty() ? (int) $overdue->first()->due_on->diffInDays(now()) : 0,
                ];
            });

        $open = fn () => PlanInstallment::query()->tap($unpaid)
            ->whereHas('plan', fn (Builder $q) => $q->where('status', 'active')->tap($scope));

        return Inertia::render('admin/payment-plans/index', [
            'plans' => $plans,
            'filters' => ['view' => $view, 'q' => $filters['q'] ?? ''],
            'views' => self::VIEWS,
            'summary' => [
                'owed' => round((float) $open()->sum(DB::raw('amount - paid')), 2),
                'overdue' => round((float) $open()->where('due_on', '<', $today)->sum(DB::raw('amount - paid')), 2),
                'week' => round((float) $open()->whereBetween('due_on', [$today, $week])->sum(DB::raw('amount - paid')), 2),
                'clients_late' => PaymentPlan::query()->tap($scope)->where('status', 'active')->whereHas('schedule', fn (Builder $i) => $i->tap($unpaid)->where('due_on', '<', $today))->count(),
            ],
        ]);
    }
}
