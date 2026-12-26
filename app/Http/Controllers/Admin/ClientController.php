<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Media\UploadPhoto;
use App\Actions\Pos\RedeemSession;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Client;
use App\Models\ClientPoint;
use App\Models\ClientSession;
use App\Models\Employee;
use App\Models\Lead;
use App\Models\Organization;
use App\Models\Payment;
use App\Models\PaymentPlan;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Specialist;
use App\Notifications\ClinicMail;
use App\Support\BranchAccess;
use App\Support\ClientContact;
use App\Support\Phone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Clients: everyone who has bought. The profile gathers what the clinic knows
 * about one person: visits, treatments, purchases, payments and balance,
 * sessions left, payment plans and points. Money shows only to till users
 * (pos.view); phone and email are masked without clients.contacts.
 */
class ClientController extends Controller
{
    public const SORTS = [
        'name' => 'Name',
        'newest' => 'Newest',
        'last_visit' => 'Last purchase',
        'spend' => 'Paid to date',
        'points' => 'Points',
    ];

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:80'],
            'filter' => ['nullable', Rule::in(['all', 'vip', 'portal', 'owing'])],
            'sort' => ['nullable', Rule::in(array_keys(self::SORTS))],
            'dir' => ['nullable', Rule::in(['asc', 'desc'])],
        ]);
        $branch = BranchAccess::current($request);
        $sort = $filters['sort'] ?? 'name';
        $dir = $filters['dir'] ?? ($sort === 'name' ? 'asc' : 'desc');
        $counted = fn ($q) => $q->where('status', '!=', 'void');

        $clients = Client::query()
            ->with('branch:id,name')
            ->withSum(['sales as paid' => $counted], 'amount_paid')
            ->withSum(['sales as billed' => $counted], 'total')
            ->withMax('sales as last_sale', 'created_at')
            ->when($branch, fn (Builder $q) => $q->where(fn (Builder $q) => $q->where('branch_id', $branch)->orWhereHas('sales', fn (Builder $s) => $s->where('branch_id', $branch))))
            ->when($filters['q'] ?? null, function (Builder $q, string $term) {
                $digits = (string) preg_replace('/\D/', '', $term);
                $q->where(fn (Builder $q) => $q
                    ->where('first_name', 'like', "%{$term}%")
                    ->orWhere('last_name', 'like', "%{$term}%")
                    ->orWhereRaw("concat(first_name, ' ', coalesce(last_name, '')) like ?", ["%{$term}%"])
                    ->orWhere('email', 'like', "%{$term}%")
                    // 0917..., 917..., +63917... all end in the same digits.
                    ->when(strlen($digits) >= 4, fn (Builder $q) => $q->orWhere('phone', 'like', '%'.ltrim(str_starts_with($digits, '63') ? substr($digits, 2) : $digits, '0').'%')));
            })
            ->when(($filters['filter'] ?? 'all') === 'vip', fn (Builder $q) => $q->where('is_vip', true))
            ->when(($filters['filter'] ?? 'all') === 'portal', fn (Builder $q) => $q->whereNotNull('portal_enabled_at'))
            ->when(($filters['filter'] ?? 'all') === 'owing', fn (Builder $q) => $q->whereHas('sales', fn (Builder $s) => $s->whereIn('status', ['unpaid', 'partial'])))
            ->when($sort === 'name', fn (Builder $q) => $q->orderBy('first_name', $dir)->orderBy('last_name', $dir))
            ->when($sort === 'newest', fn (Builder $q) => $q->orderBy('id', $dir))
            ->when($sort === 'last_visit', fn (Builder $q) => $q->orderBy('last_sale', $dir))
            ->when($sort === 'spend', fn (Builder $q) => $q->orderBy('paid', $dir))
            ->when($sort === 'points', fn (Builder $q) => $q->orderBy('points', $dir))
            ->paginate(30)
            ->withQueryString()
            ->through(fn (Client $c) => [
                'id' => $c->id,
                'name' => $c->fullName(),
                'phone' => ClientContact::phone($c->phone),
                'email' => ClientContact::email($c->email),
                'photo' => $c->photo,
                'branch' => $c->branch?->name,
                'is_vip' => $c->is_vip,
                'portal' => $c->portal_enabled_at !== null,
                'points' => $c->points,
                'paid' => round((float) $c->paid, 2),
                'balance' => round((float) $c->billed - (float) $c->paid, 2),
                'last_sale' => $c->last_sale ? (string) $c->last_sale : null,
            ]);

        return Inertia::render('admin/clients/index', [
            'clients' => $clients,
            'filters' => ['q' => $filters['q'] ?? '', 'filter' => $filters['filter'] ?? 'all', 'sort' => $sort, 'dir' => $dir],
            'sorts' => self::SORTS,
            'showMoney' => $request->user()->can('pos.view'),
            'branches' => Branch::where('is_active', true)->orderBy('id')->get(['id', 'name']),
        ]);
    }

    /** The till's client picker: name, email or mobile, six at a time. */
    public function search(Request $request): JsonResponse
    {
        $term = trim($request->string('q')->limit(80, '')->toString());
        $digits = (string) preg_replace('/\D/', '', $term);

        return response()->json(mb_strlen($term) < 2 ? [] : Client::query()
            ->where(fn (Builder $q) => $q
                ->where('first_name', 'like', "%{$term}%")
                ->orWhere('last_name', 'like', "%{$term}%")
                ->orWhereRaw("concat(first_name, ' ', coalesce(last_name, '')) like ?", ["%{$term}%"])
                ->orWhere('email', 'like', "%{$term}%")
                ->when(strlen($digits) >= 4, fn (Builder $q) => $q->orWhere('phone', 'like', '%'.ltrim(str_starts_with($digits, '63') ? substr($digits, 2) : $digits, '0').'%')))
            ->orderBy('first_name')
            ->limit(6)
            ->get()
            ->map(fn (Client $c) => PosController::clientPayload($c)));
    }

    /** Uses prepaid sessions: the recipe comes off the shelf of the branch giving it. */
    public function redeem(Request $request, Client $client, ClientSession $session, RedeemSession $redeem): RedirectResponse
    {
        abort_unless($session->client_id === $client->id, 404);
        $data = $request->validate([
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')->where('organization_id', $client->organization_id)],
            'quantity' => ['required', 'integer', 'min:1', 'max:'.max(1, $session->remaining())],
            'specialist_id' => ['nullable', 'integer', Rule::exists('specialists', 'id')->where('organization_id', $client->organization_id)],
            'note' => ['nullable', 'string', 'max:255'],
            'employee_id' => ['nullable', 'integer', Rule::exists('employees', 'id')->where('organization_id', $client->organization_id)],
            'started_at' => ['nullable', 'date_format:H:i'],
            'ended_at' => ['nullable', 'date_format:H:i', 'after:started_at'],
            'add_ons' => ['nullable', 'string', 'max:255'],
            'requests' => ['nullable', 'string', 'max:500'],
            'voucher_kind' => ['nullable', Rule::in(['fixed', 'percent'])],
            'voucher_rate' => ['nullable', 'required_with:voucher_kind', 'numeric', 'gt:0', 'max:1000000'],
        ], [
            'quantity.max' => 'Only '.$session->remaining().' left.',
            'ended_at.after' => 'The end time is before the start.',
            'voucher_rate.required_with' => 'Enter the voucher amount or percent.',
        ]);

        $voucher = null;
        if (! empty($data['voucher_kind'])) {
            abort_unless($request->user()->can('payroll.vouchers'), 403);
            if (empty($data['employee_id'])) {
                return back()->withErrors(['employee_id' => 'Choose who gave the session for the voucher.']);
            }
            if ($data['voucher_kind'] === 'percent' && $data['voucher_rate'] > 100) {
                return back()->withErrors(['voucher_rate' => 'A percent is at most 100.']);
            }
            $voucher = ['kind' => $data['voucher_kind'], 'rate' => $data['voucher_rate']];
        }

        $home = BranchAccess::canSeeAll($request->user()) ? null : BranchAccess::home($request->user());
        abort_if($home !== null && (int) $data['branch_id'] !== $home, 403);

        $redeem($session, Branch::findOrFail($data['branch_id']), $request->user(), (int) $data['quantity'], $data['specialist_id'] ?? null, null, $data['note'] ?? null, [
            'employee_id' => $data['employee_id'] ?? null,
            'started_at' => $data['started_at'] ?? null,
            'ended_at' => $data['ended_at'] ?? null,
            'add_ons' => $data['add_ons'] ?? null,
            'requests' => $data['requests'] ?? null,
            'voucher' => $voucher,
        ]);
        AuditLog::record('clients.session', "Used {$data['quantity']} of {$client->fullName()}'s {$session->name}", $client);

        return back()->with('success', $session->fresh()->remaining().' '.$session->name.' left.');
    }

    public function store(Request $request): RedirectResponse
    {
        $client = Client::create($this->validated($request));
        AuditLog::record('clients.create', "Added the client {$client->fullName()}", $client);

        return to_route('admin.clients.show', $client)->with('success', "{$client->fullName()} added.");
    }

    /** From a lead: open its client, making one first if the lead has none. */
    public function fromLead(Lead $lead): RedirectResponse
    {
        $client = Client::forSale(null, $lead, null, null, $lead->branch_id);

        return to_route('admin.clients.show', $client);
    }

    public function update(Request $request, Client $client): RedirectResponse
    {
        $client->update($this->validated($request, $client));
        AuditLog::record('clients.update', "Edited the client {$client->fullName()}", $client);

        return back()->with('success', 'Profile saved.');
    }

    public function destroy(Client $client): RedirectResponse
    {
        $name = $client->fullName();
        // Sales and enquiries stay (they are records of what happened); they just lose the link.
        (new UploadPhoto('clients'))->discard($client->photoPath());
        $client->delete();
        AuditLog::record('clients.delete', "Deleted the client {$name}");

        return to_route('admin.clients.index')->with('success', "{$name} deleted. Their sales keep their name.");
    }

    public function show(Request $request, Client $client): Response
    {
        $client->load(['branch:id,name', 'leads:id,client_id,source,stage,created_at,treatment_id', 'leads.treatment:id,name']);
        $money = $request->user()->can('pos.view');

        $sales = $client->sales()->with(['items', 'branch:id,name'])->latest()->get();
        $kept = $sales->where('status', '!=', 'void');
        $payments = Payment::whereIn('sale_id', $sales->pluck('id'))->with(['sale:id,reference', 'user:id,name'])->latest('paid_at')->get();
        $appointments = $client->appointments()->with(['treatment:id,name', 'specialist:id,name', 'branch:id,name'])->latest('starts_at')->get();
        $completed = $appointments->where('status', 'completed');

        // Treatments undergone: every service line sold, and every completed visit.
        $treatments = $kept->flatMap(fn (Sale $s) => $s->items->where('kind', '!=', 'product')->map(fn (SaleItem $i) => [
            'date' => $s->created_at->toIso8601String(),
            'name' => $i->description,
            'quantity' => $i->quantity,
            'branch' => $s->branch?->name,
            'source' => 'Purchased',
        ]))->concat($completed->map(fn (Appointment $a) => [
            'date' => $a->starts_at->toIso8601String(),
            'name' => $a->treatment?->name ?? $a->service_name ?? 'Treatment',
            'quantity' => 1,
            'branch' => $a->branch?->name,
            'source' => 'Visit with '.$a->specialist?->name,
        ]))->sortByDesc('date')->values();

        $timeline = collect()
            ->concat($kept->map(fn (Sale $s) => [
                'date' => $s->created_at->toIso8601String(),
                'type' => 'sale',
                'title' => $money ? 'Bought '.$s->items->pluck('description')->join(', ') : 'Purchase at '.$s->branch?->name,
                'detail' => $money ? $s->reference.' · '.(Sale::STATUSES[$s->status] ?? $s->status) : $s->branch?->name,
                'amount' => $money ? (float) $s->total : null,
                'sale' => $money ? $s->id : null,
            ]))
            ->concat($appointments->map(fn (Appointment $a) => [
                'date' => $a->starts_at->toIso8601String(),
                'type' => 'visit',
                'title' => ($a->treatment?->name ?? $a->service_name ?? 'Visit').' at '.$a->branch?->name,
                'detail' => (Appointment::STATUSES[$a->status] ?? $a->status).' · '.$a->specialist?->name,
                'amount' => null,
                'sale' => null,
            ]))
            ->concat($client->leads->map(fn (Lead $l) => [
                'date' => $l->created_at->toIso8601String(),
                'type' => 'enquiry',
                'title' => 'Enquiry via '.(Lead::SOURCES[$l->source] ?? $l->source),
                'detail' => $l->treatment?->name,
                'amount' => null,
                'sale' => null,
            ]))
            ->sortByDesc('date')->values()->take(100)->values();

        return Inertia::render('admin/clients/show', [
            'client' => [
                'id' => $client->id,
                'first_name' => $client->first_name,
                'last_name' => $client->last_name,
                'name' => $client->fullName(),
                'email' => ClientContact::email($client->email),
                'phone' => ClientContact::phone($client->phone),
                'masked' => ! ClientContact::canSee(),
                'birthdate' => $client->birthdate?->toDateString(),
                'gender' => $client->gender,
                'address' => $client->address,
                'notes' => $client->notes,
                'photo' => $client->photo,
                'branch_id' => $client->branch_id,
                'branch' => $client->branch?->name,
                'is_vip' => $client->is_vip,
                'marketing_consent' => $client->marketing_consent,
                'points' => $client->points,
                'portal' => $client->hasPortal(),
                'last_login_at' => $client->last_login_at?->toIso8601String(),
                'since' => $client->created_at?->toIso8601String(),
            ],
            'stats' => [
                'visits' => $completed->count(),
                'last_visit' => $completed->max('starts_at')?->toIso8601String() ?? $kept->max('created_at')?->toIso8601String(),
                'purchases' => $kept->count(),
                'paid' => $money ? round((float) $payments->sum('amount'), 2) : null,
                'balance' => $money ? round((float) $kept->where('status', '!=', 'refunded')->sum(fn (Sale $s) => max(0, $s->total - $s->amount_paid)), 2) : null,
                'treatments' => $treatments->count(),
            ],
            'timeline' => $timeline,
            'treatments' => $treatments,
            'appointments' => $appointments->take(50)->map(fn (Appointment $a) => [
                'id' => $a->id,
                'date' => $a->starts_at->toIso8601String(),
                'treatment' => $a->treatment?->name ?? $a->service_name,
                'specialist' => $a->specialist?->name,
                'branch' => $a->branch?->name,
                'status' => Appointment::STATUSES[$a->status] ?? $a->status,
            ])->values(),
            'sales' => $money ? $sales->map(fn (Sale $s) => [
                'id' => $s->id,
                'reference' => $s->reference,
                'date' => $s->created_at->toIso8601String(),
                'branch' => $s->branch?->name,
                'items' => $s->items->map(fn (SaleItem $i) => $i->quantity > 1 ? "{$i->description} x{$i->quantity}" : $i->description)->join(', '),
                'total' => (float) $s->total,
                'paid' => (float) $s->amount_paid,
                'balance' => $s->status === 'void' ? 0 : max(0, round($s->total - $s->amount_paid, 2)),
                'status' => $s->status,
            ])->values() : [],
            'payments' => $money ? $payments->map(fn (Payment $p) => [
                'id' => $p->id,
                'date' => $p->paid_at->toIso8601String(),
                'reference' => $p->sale?->reference,
                'sale_id' => $p->sale_id,
                'method' => $p->methodLabel(),
                'type' => $p->type,
                'amount' => (float) $p->amount,
                'by' => $p->user?->name,
            ])->values() : [],
            'points' => $client->pointEntries()->with('user:id,name')->limit(100)->get()->map(fn (ClientPoint $p) => [
                'id' => $p->id,
                'date' => $p->created_at->toIso8601String(),
                'points' => $p->points,
                'reason' => $p->reason,
                'by' => $p->user?->name,
            ]),
            'enquiries' => $client->leads->map(fn (Lead $l) => [
                'id' => $l->id,
                'date' => $l->created_at->toIso8601String(),
                'source' => Lead::SOURCES[$l->source] ?? $l->source,
                'stage' => Lead::STAGES[$l->stage] ?? $l->stage,
                'treatment' => $l->treatment?->name,
            ])->values(),
            'sessions' => $client->sessions()->with(['redemptions.branch:id,name', 'redemptions.specialist:id,name', 'redemptions.employee:id,name', 'redemptions.user:id,name'])->get()->map(fn (ClientSession $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'total' => $s->total,
                'used' => $s->used,
                'remaining' => $s->remaining(),
                'expires_on' => $s->expires_on?->toDateString(),
                'expired' => $s->isExpired(),
                'history' => $s->redemptions->map(fn ($r) => [
                    'date' => $r->redeemed_at->toIso8601String(),
                    'quantity' => $r->quantity,
                    'branch' => $r->branch?->name,
                    'by' => $r->employee?->name ?? $r->specialist?->name ?? $r->user?->name,
                    'note' => $r->note,
                    'time' => $r->started_at ? substr($r->started_at, 0, 5).($r->ended_at ? ' to '.substr($r->ended_at, 0, 5) : '') : null,
                    'add_ons' => $r->add_ons,
                    'requests' => $r->requests,
                ])->values(),
            ])->values(),
            'plans' => $money ? $client->plans()->with(['schedule', 'sale:id,reference,total,amount_paid'])->get()->map(fn (PaymentPlan $p) => [
                'id' => $p->id,
                'sale_id' => $p->sale_id,
                'reference' => $p->sale?->reference,
                'type' => PaymentPlan::TYPES[$p->type],
                'status' => $p->status,
                'balance' => $p->sale ? max(0, round($p->sale->total - $p->sale->amount_paid, 2)) : 0,
                'schedule' => $p->schedule->map(fn ($i) => ['sequence' => $i->sequence, 'due_on' => $i->due_on->toDateString(), 'amount' => $i->amount, 'paid' => $i->paid, 'state' => $i->state()])->values(),
            ])->values() : [],
            'specialists' => Specialist::where('is_active', true)->orderBy('sort')->get(['id', 'name']),
            // Who can be recorded as giving a session (and earn a voucher for it).
            'staffOnRoll' => Employee::active()->orderByDesc('practitioner')->orderBy('name')->get(['id', 'name', 'position']),
            'branchId' => BranchAccess::current($request) ?? BranchAccess::home($request->user()) ?? Branch::where('is_active', true)->value('id'),
            'statuses' => Sale::STATUSES,
            'branches' => Branch::where('is_active', true)->orderBy('id')->get(['id', 'name']),
        ]);
    }

    public function photo(Request $request, Client $client): JsonResponse
    {
        $data = $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:'.UploadPhoto::uploadLimitKilobytes()],
        ], [
            'photo.max' => 'Keep the photo under '.(round(UploadPhoto::uploadLimitKilobytes() / 1024).'MB').'.',
            'photo.required' => 'That photo was too large for this server to receive.',
            'photo.mimes' => 'A photo has to be a JPG, PNG or WebP.',
        ]);

        $path = (new UploadPhoto('clients'))($data['photo'], $client->fullName(), $client->photoPath());
        $client->update(['photo' => $path]);

        return response()->json(['path' => $path, 'url' => asset(ltrim($path, '/'))]);
    }

    public function removePhoto(Client $client): JsonResponse
    {
        (new UploadPhoto('clients'))->discard($client->photoPath());
        $client->update(['photo' => null]);

        return response()->json(['path' => null, 'url' => null]);
    }

    /**
     * Switches the client's portal sign-in on with a first password, or off.
     * The password is shown once, on the screen, for the desk to hand over.
     */
    public function portal(Request $request, Client $client): RedirectResponse
    {
        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
            'password' => ['nullable', 'string', Password::min(8)],
        ]);

        if (! $data['enabled']) {
            $client->forceFill(['portal_enabled_at' => null, 'remember_token' => Str::random(60)])->save();
            AuditLog::record('clients.portal.off', "Switched off portal sign-in for {$client->fullName()}", $client);

            return back()->with('success', 'Portal sign-in switched off.');
        }

        if (blank($client->email) && blank($client->phone)) {
            return back()->withErrors(['password' => 'Add an email or a mobile number first: that is what the client signs in with.']);
        }

        $password = $data['password'] ?: Str::password(10, symbols: false);
        $client->forceFill(['password' => $password, 'portal_enabled_at' => now()])->save();
        AuditLog::record('clients.portal.on', "Gave portal sign-in to {$client->fullName()}", $client);

        // The client can also choose their own password from the email, rather than wait for the desk.
        if (filled($client->email)) {
            ClinicMail::send($client->email, 'Your '.config('clinic.name').' client account', [
                'Your client account is ready: your appointments, treatments, payments and points in one place.',
                "Sign in with this email address ({$client->email}) or your mobile number, using the password the clinic gave you, or set your own with the button below. The link works for 24 hours.",
            ], 'Set your password', route('portal.password.reset', ['token' => PasswordBroker::broker('clients')->createToken($client), 'email' => $client->email]), $client->first_name);
        }

        return back()->with('success', "Portal sign-in is on. First password: {$password} (give it to the client; it is not shown again).");
    }

    public function points(Request $request, Client $client): RedirectResponse
    {
        $data = $request->validate([
            'points' => ['required', 'integer', 'not_in:0', 'between:-100000,100000'],
            'reason' => ['required', 'string', 'max:160'],
        ], ['points.not_in' => 'Enter the points to add, or a minus number to take away.']);

        $client->addPoints($data['points'], $data['reason'], null, $request->user());
        AuditLog::record('clients.points', sprintf('%s %d points for %s: %s', $data['points'] > 0 ? 'Added' : 'Took', abs($data['points']), $client->fullName(), $data['reason']), $client);

        return back()->with('success', 'Points updated.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Client $client = null): array
    {
        $org = $client->organization_id ?? Organization::current()?->id;

        // A masked number or email posted back unchanged keeps what is saved.
        $masked = fn (string $field) => $client && str_contains((string) $request->input($field), '•');
        $request->merge([
            'phone' => $masked('phone') ? $client->phone : Phone::normalize($request->input('phone')),
            'email' => $masked('email') ? $client->email : (filled($request->input('email')) ? mb_strtolower(trim((string) $request->input('email'))) : null),
        ]);

        return $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'phone' => ['nullable', 'required_without:email', 'regex:/^\+[0-9]{8,15}$/', Rule::unique('clients', 'phone')->where('organization_id', $org)->ignore($client?->id)],
            'email' => ['nullable', 'email', 'max:160', Rule::unique('clients', 'email')->where('organization_id', $org)->ignore($client?->id)],
            'birthdate' => ['nullable', 'date', 'before:today', 'after:1900-01-01'],
            'gender' => ['nullable', Rule::in(['female', 'male', 'other'])],
            'address' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'branch_id' => ['nullable', 'integer', Rule::exists('branches', 'id')->where('organization_id', $org)],
            'is_vip' => ['boolean'],
            'marketing_consent' => ['boolean'],
        ], [
            'phone.required_without' => 'Add a mobile number or an email.',
            'phone.regex' => 'Enter a mobile number, for example 0917 123 4567.',
            'phone.unique' => 'Another client already has this number.',
            'email.unique' => 'Another client already has this email.',
        ]);
    }
}
