<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ClientSession;
use App\Models\Employee;
use App\Models\Sale;
use App\Models\SessionRedemption;
use App\Support\BranchAccess;
use App\Support\ClientContact;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Every client's sessions in one place (owner, 2026-10-27): courses and
 * package sessions still to be used, who is running out of time, and who
 * has not been back. Using a session happens on the client's profile.
 */
class SessionTrackerController extends Controller
{
    public const VIEWS = [
        'open' => 'Sessions left',
        'expiring' => 'Expiring in 30 days',
        'idle' => 'Not seen in 30 days',
        'done' => 'Finished',
        'expired' => 'Expired',
    ];

    /**
     * Every session given: when, by whom, the add-ons and requests, and how
     * the sale behind it stands.
     */
    public function log(Request $request): Response
    {
        $filters = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'employee' => ['nullable', 'integer'],
            'q' => ['nullable', 'string', 'max:80'],
        ]);
        $from = $filters['from'] ?? now()->subDays(29)->toDateString();
        $to = $filters['to'] ?? now()->toDateString();
        $branch = BranchAccess::current($request);

        $rows = SessionRedemption::query()
            ->with(['clientSession.client:id,first_name,last_name,phone', 'clientSession.saleItem.sale:id,reference,status,total,amount_paid', 'employee:id,name', 'specialist:id,name', 'branch:id,name', 'user:id,name', 'vouchers:id,session_redemption_id,amount,status'])
            ->whereBetween('redeemed_at', [$from.' 00:00:00', $to.' 23:59:59'])
            ->when($branch, fn (Builder $q) => $q->where('branch_id', $branch))
            ->when($filters['employee'] ?? null, fn (Builder $q, int $e) => $q->where('employee_id', $e))
            ->when($filters['q'] ?? null, fn (Builder $q, string $t) => $q->whereHas('clientSession', fn (Builder $s) => $s->where('name', 'like', "%{$t}%")
                ->orWhereHas('client', fn (Builder $c) => $c->whereRaw("concat(first_name, ' ', coalesce(last_name, '')) like ?", ["%{$t}%"]))))
            ->latest('redeemed_at')
            ->paginate(40)
            ->withQueryString()
            ->through(function (SessionRedemption $r) {
                $sale = $r->clientSession?->saleItem?->sale;

                return [
                    'id' => $r->id,
                    'date' => $r->redeemed_at->toIso8601String(),
                    'time' => $r->started_at ? substr($r->started_at, 0, 5).($r->ended_at ? ' to '.substr($r->ended_at, 0, 5) : '') : null,
                    'client_id' => $r->clientSession?->client_id,
                    'client' => $r->clientSession?->client?->fullName(),
                    'session' => $r->clientSession?->name,
                    'quantity' => $r->quantity,
                    'staff' => $r->employee?->name ?? $r->specialist?->name,
                    'recorded_by' => $r->user?->name,
                    'branch' => $r->branch?->name,
                    'add_ons' => $r->add_ons,
                    'requests' => $r->requests,
                    'note' => $r->note,
                    'sale_id' => $sale?->id,
                    'sale' => $sale?->reference,
                    'payment' => $sale ? (Sale::STATUSES[$sale->status] ?? $sale->status) : null,
                    'balance' => $sale ? max(0, round($sale->total - $sale->amount_paid, 2)) : null,
                    'voucher' => (float) $r->vouchers->where('status', '!=', 'void')->sum('amount') ?: null,
                ];
            });

        return Inertia::render('admin/sessions/log', [
            'rows' => $rows,
            'filters' => ['from' => $from, 'to' => $to, 'employee' => $filters['employee'] ?? '', 'q' => $filters['q'] ?? ''],
            'employees' => Employee::active()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'view' => ['nullable', Rule::in(array_keys(self::VIEWS))],
            'q' => ['nullable', 'string', 'max:80'],
        ]);
        $view = $filters['view'] ?? 'open';
        $today = now()->toDateString();
        $branch = BranchAccess::current($request);
        $lastUsed = '(select max(redeemed_at) from session_redemptions where session_redemptions.client_session_id = client_sessions.id)';

        $scope = fn (Builder $q, string $v) => match ($v) {
            'open' => $q->open(),
            'expiring' => $q->open()->whereNotNull('expires_on')->where('expires_on', '<=', now()->addDays(30)->toDateString()),
            'idle' => $q->open()->whereRaw("coalesce({$lastUsed}, client_sessions.created_at) < ?", [now()->subDays(30)]),
            'done' => $q->whereColumn('used', '>=', 'total')->where('total', '>', 0),
            'expired' => $q->whereColumn('used', '<', 'total')->whereNotNull('expires_on')->where('expires_on', '<', $today),
            default => $q,
        };
        $base = fn () => ClientSession::query()
            ->whereHas('client', fn (Builder $c) => $c->when($branch, fn (Builder $c) => $c->where(fn (Builder $c) => $c->where('branch_id', $branch)->orWhereNull('branch_id'))))
            ->when($filters['q'] ?? null, fn (Builder $q, string $t) => $q->where(fn (Builder $q) => $q
                ->where('name', 'like', "%{$t}%")
                ->orWhereHas('client', fn (Builder $c) => $c->whereRaw("concat(first_name, ' ', coalesce(last_name, '')) like ?", ["%{$t}%"]))));

        $sessions = $base()->tap(fn (Builder $q) => $scope($q, $view))
            ->with(['client:id,first_name,last_name,phone,photo,is_vip'])
            ->select('client_sessions.*')
            ->selectRaw("{$lastUsed} as last_used")
            ->orderByRaw('expires_on is null, expires_on')
            ->orderByDesc('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (ClientSession $s) => [
                'id' => $s->id,
                'client_id' => $s->client_id,
                'client' => $s->client?->fullName(),
                'phone' => ClientContact::phone($s->client?->phone),
                'photo' => $s->client?->photo,
                'is_vip' => (bool) $s->client?->is_vip,
                'name' => $s->name,
                'total' => $s->total,
                'used' => $s->used,
                'remaining' => $s->remaining(),
                'expires_on' => $s->expires_on?->toDateString(),
                'last_used' => $s->last_used ? (string) $s->last_used : null,
                'bought' => $s->created_at?->toIso8601String(),
            ]);

        return Inertia::render('admin/sessions/index', [
            'sessions' => $sessions,
            'filters' => ['view' => $view, 'q' => $filters['q'] ?? ''],
            'views' => self::VIEWS,
            'counts' => collect(array_keys(self::VIEWS))->mapWithKeys(fn ($v) => [$v => $scope($base(), $v)->count()]),
            'left' => (int) $base()->open()->sum(DB::raw('total - used')),
        ]);
    }
}
