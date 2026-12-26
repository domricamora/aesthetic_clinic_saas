<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Support\BranchAccess;
use App\Support\Csv;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The sales report (owner, 2026-10-27): what was sold and what came in, for
 * a day, a week, a month or any range, against the period just before. Sold
 * is the receipts written in the window; collected is the money taken in the
 * window, whenever the sale was (installments land here).
 */
class ReportController extends Controller
{
    public const PRESETS = [
        'today' => 'Today',
        'yesterday' => 'Yesterday',
        'week' => 'This week',
        'last7' => 'Last 7 days',
        'month' => 'This month',
        'last30' => 'Last 30 days',
        'custom' => 'Custom',
    ];

    public const KINDS = ['service' => 'Services', 'product' => 'Products', 'package' => 'Packages', 'promotion' => 'Promotions', 'custom' => 'Custom lines'];

    public function sales(Request $request): Response
    {
        [$preset, $from, $to] = $this->window($request);
        $branch = BranchAccess::current($request);
        $days = (int) $from->diffInDays($to) + 1;
        $previousTo = $from->subDay();
        $previousFrom = $previousTo->subDays($days - 1);

        // Qualified: the branch and cashier breakdowns join tables with the same column names.
        $sales = fn (CarbonImmutable $a, CarbonImmutable $b) => Sale::query()
            ->where('sales.status', '!=', 'void')
            ->whereBetween('sales.created_at', [$a->startOfDay(), $b->endOfDay()])
            ->when($branch, fn (Builder $q) => $q->where('sales.branch_id', $branch));
        $payments = fn (CarbonImmutable $a, CarbonImmutable $b) => Payment::query()
            ->whereBetween('paid_at', [$a->startOfDay(), $b->endOfDay()])
            ->whereHas('sale', fn (Builder $q) => $q->when($branch, fn (Builder $q) => $q->where('branch_id', $branch)));

        $totals = fn (CarbonImmutable $a, CarbonImmutable $b) => [
            'count' => $sales($a, $b)->count(),
            'gross' => round((float) $sales($a, $b)->sum('subtotal'), 2),
            'discounts' => round((float) $sales($a, $b)->sum('discount_amount'), 2),
            'net' => round((float) $sales($a, $b)->sum('total'), 2),
            'collected' => round((float) $payments($a, $b)->where('type', 'payment')->sum('amount'), 2),
            'refunds' => round(abs((float) $payments($a, $b)->where('type', 'refund')->sum('amount')), 2),
            'outstanding' => round((float) $sales($a, $b)->whereNotIn('status', ['refunded'])->sum(DB::raw('total - amount_paid')), 2),
            'cost' => round((float) SaleItem::whereIn('sale_id', $sales($a, $b)->select('id'))->sum('cost'), 2),
        ];

        $now = $totals($from, $to);
        $before = $totals($previousFrom, $previousTo);
        $now['average'] = $now['count'] > 0 ? round($now['net'] / $now['count'], 2) : 0.0;
        $before['average'] = $before['count'] > 0 ? round($before['net'] / $before['count'], 2) : 0.0;

        // One point a day, or a month for anything longer than two months.
        $monthly = $days > 62;
        $bucket = $monthly ? "DATE_FORMAT(created_at, '%Y-%m')" : 'DATE(created_at)';
        $paidBucket = $monthly ? "DATE_FORMAT(paid_at, '%Y-%m')" : 'DATE(paid_at)';
        $soldBy = $sales($from, $to)->selectRaw("{$bucket} as k, sum(total) as v")->groupBy('k')->pluck('v', 'k');
        $inBy = $payments($from, $to)->where('type', 'payment')->selectRaw("{$paidBucket} as k, sum(amount) as v")->groupBy('k')->pluck('v', 'k');
        $series = [];
        for ($d = $from; $d->lte($to); $d = $monthly ? $d->addMonthNoOverflow()->startOfMonth() : $d->addDay()) {
            $k = $monthly ? $d->format('Y-m') : $d->toDateString();
            $series[] = ['label' => $monthly ? $d->format('M Y') : $d->format('j M'), 'sold' => round((float) ($soldBy[$k] ?? 0), 2), 'collected' => round((float) ($inBy[$k] ?? 0), 2)];
        }

        $items = SaleItem::query()->whereIn('sale_id', $sales($from, $to)->select('id'));

        return Inertia::render('admin/reports/sales', [
            'preset' => $preset,
            'presets' => self::PRESETS,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'previous' => ['from' => $previousFrom->toDateString(), 'to' => $previousTo->toDateString()],
            'totals' => $now,
            'before' => $before,
            'series' => $series,
            'kinds' => (clone $items)->selectRaw('kind, sum(line_total) as total, sum(quantity) as quantity')->groupBy('kind')->get()
                ->map(fn ($r) => ['label' => self::KINDS[$r->kind] ?? $r->kind, 'value' => round((float) $r->total, 2), 'note' => (int) $r->quantity.' sold'])->sortByDesc('value')->values(),
            'items' => (clone $items)->selectRaw('description, kind, sum(line_total) as total, sum(quantity) as quantity')->groupBy('description', 'kind')->orderByDesc('total')->limit(15)->get()
                ->map(fn ($r) => ['label' => $r->description, 'value' => round((float) $r->total, 2), 'note' => (int) $r->quantity.' x · '.(self::KINDS[$r->kind] ?? $r->kind)]),
            'branches' => $sales($from, $to)->join('branches', 'branches.id', '=', 'sales.branch_id')->selectRaw('branches.name as name, sum(sales.total) as total, count(*) as n')->groupBy('branches.name')->orderByDesc('total')->get()
                ->map(fn ($r) => ['label' => $r->name, 'value' => round((float) $r->total, 2), 'note' => $r->n.' sales']),
            'cashiers' => $sales($from, $to)->join('users', 'users.id', '=', 'sales.user_id')->selectRaw('users.name as name, sum(sales.total) as total, count(*) as n')->groupBy('users.name')->orderByDesc('total')->get()
                ->map(fn ($r) => ['label' => $r->name, 'value' => round((float) $r->total, 2), 'note' => $r->n.' sales']),
            'methods' => $payments($from, $to)->where('type', 'payment')->selectRaw('method, sum(amount) as total, count(*) as n')->groupBy('method')->orderByDesc('total')->get()
                ->map(fn ($r) => ['label' => Payment::METHODS[$r->method] ?? $r->method, 'value' => round((float) $r->total, 2), 'note' => $r->n.' payments']),
        ]);
    }

    /** One row per receipt in the window, for a spreadsheet. */
    public function export(Request $request): StreamedResponse
    {
        [, $from, $to] = $this->window($request);
        $branch = BranchAccess::current($request);

        return response()->streamDownload(function () use ($from, $to, $branch) {
            $out = fopen('php://output', 'w');
            Csv::put($out, ['Date', 'Receipt', 'Branch', 'Cashier', 'Client', 'Items', 'Subtotal', 'Discount', 'Total', 'Paid', 'Balance', 'Status']);
            Sale::with(['items:id,sale_id,description,quantity', 'branch:id,name', 'user:id,name'])
                ->where('status', '!=', 'void')
                ->whereBetween('created_at', [$from->startOfDay(), $to->endOfDay()])
                ->when($branch, fn (Builder $q) => $q->where('branch_id', $branch))
                ->orderBy('created_at')
                ->chunk(500, function ($chunk) use ($out) {
                    foreach ($chunk as $s) {
                        Csv::put($out, [
                            $s->created_at->format('Y-m-d H:i'), $s->reference, $s->branch?->name, $s->user?->name, $s->client_name,
                            $s->items->map(fn ($i) => $i->quantity > 1 ? "{$i->description} x{$i->quantity}" : $i->description)->join('; '),
                            $s->subtotal, $s->discount_amount, $s->total, $s->amount_paid, round($s->total - $s->amount_paid, 2), Sale::STATUSES[$s->status] ?? $s->status,
                        ]);
                    }
                });
            fclose($out);
        }, "sales-{$from->toDateString()}-to-{$to->toDateString()}.csv", ['Content-Type' => 'text/csv']);
    }

    /** @return array{0: string, 1: CarbonImmutable, 2: CarbonImmutable} */
    private function window(Request $request): array
    {
        $data = $request->validate([
            'preset' => ['nullable', Rule::in(array_keys(self::PRESETS))],
            'from' => ['nullable', 'date_format:Y-m-d', 'required_if:preset,custom'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from', 'before_or_equal:+1 day'],
        ], ['to.after_or_equal' => 'The end date is before the start date.']);

        $today = CarbonImmutable::today();
        $preset = $data['preset'] ?? (isset($data['from']) ? 'custom' : 'today');

        [$from, $to] = match ($preset) {
            'yesterday' => [$today->subDay(), $today->subDay()],
            'week' => [$today->startOfWeek(), $today],
            'last7' => [$today->subDays(6), $today],
            'month' => [$today->startOfMonth(), $today],
            'last30' => [$today->subDays(29), $today],
            'custom' => [CarbonImmutable::parse($data['from']), CarbonImmutable::parse($data['to'] ?? $data['from'])],
            default => [$today, $today],
        };

        // A year at most, so the report stays quick.
        if ($from->diffInDays($to) > 366) {
            $from = $to->subDays(366);
        }

        return [$preset, $from, $to];
    }
}
