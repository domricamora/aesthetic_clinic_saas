<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\ClientPoint;
use App\Models\ClientSession;
use App\Models\ClinicSetting;
use App\Models\Payment;
use App\Models\PaymentPlan;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Notifications\ClinicMail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The client's own page: what they have coming up, the sessions they have
 * left, what they bought and paid, what they still owe, and their points.
 * Everything is read through the signed-in client, never from a request id.
 */
class PortalController extends Controller
{
    public function home(Request $request): Response
    {
        /** @var Client $client */
        $client = $request->user('client');
        $sales = $client->sales()->where('status', '!=', 'void')->with(['items', 'branch:id,name'])->latest()->get();
        $appointments = $client->appointments()->with(['treatment:id,name', 'specialist:id,name', 'branch:id,name'])->latest('starts_at')->get();
        $day = fn ($d) => $d?->toIso8601String();

        return Inertia::render('portal/home', [
            'client' => [
                'name' => $client->fullName(),
                'first_name' => $client->first_name,
                'photo' => $client->photo,
                'is_vip' => $client->is_vip,
                'points' => $client->points,
                'email' => $client->email,
                'phone' => $client->phone,
                'since' => $day($client->created_at),
            ],
            'upcoming' => $appointments->where('starts_at', '>=', now())->whereIn('status', ['pending', 'confirmed'])->sortBy('starts_at')->values()->map(fn (Appointment $a) => [
                'id' => $a->id,
                'date' => $day($a->starts_at),
                'treatment' => $a->treatment?->name ?? $a->service_name,
                'specialist' => $a->specialist?->name,
                'branch' => $a->branch?->name,
                'status' => Appointment::STATUSES[$a->status] ?? $a->status,
            ]),
            'visits' => $appointments->where('status', 'completed')->values()->take(30)->map(fn (Appointment $a) => [
                'id' => $a->id,
                'date' => $day($a->starts_at),
                'treatment' => $a->treatment?->name ?? $a->service_name,
                'branch' => $a->branch?->name,
            ]),
            'sessions' => $client->sessions()->with('redemptions:id,client_session_id,redeemed_at,quantity')->get()->map(fn (ClientSession $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'total' => $s->total,
                'used' => $s->used,
                'remaining' => $s->remaining(),
                'expires_on' => $s->expires_on?->toDateString(),
                'expired' => $s->isExpired(),
                'last_used' => $day($s->redemptions->first()?->redeemed_at),
            ]),
            'purchases' => $sales->map(fn (Sale $s) => [
                'id' => $s->id,
                'reference' => $s->reference,
                'date' => $day($s->created_at),
                'branch' => $s->branch?->name,
                'items' => $s->items->map(fn (SaleItem $i) => $i->quantity > 1 ? "{$i->description} x{$i->quantity}" : $i->description)->join(', '),
                'total' => (float) $s->total,
                'paid' => (float) $s->amount_paid,
                'balance' => in_array($s->status, ['refunded'], true) ? 0 : max(0, round($s->total - $s->amount_paid, 2)),
                'status' => Sale::STATUSES[$s->status] ?? $s->status,
            ]),
            'payments' => Payment::whereIn('sale_id', $sales->pluck('id'))->with('sale:id,reference')->latest('paid_at')->limit(50)->get()->map(fn (Payment $p) => [
                'id' => $p->id,
                'date' => $day($p->paid_at),
                'reference' => $p->sale?->reference,
                'method' => $p->methodLabel(),
                'amount' => (float) $p->amount,
            ]),
            'plans' => $client->plans()->where('status', '!=', 'cancelled')->with(['schedule', 'sale:id,reference,total,amount_paid'])->get()->map(fn (PaymentPlan $p) => [
                'id' => $p->id,
                'reference' => $p->sale?->reference,
                'type' => PaymentPlan::TYPES[$p->type],
                'status' => $p->status,
                'balance' => $p->sale ? max(0, round($p->sale->total - $p->sale->amount_paid, 2)) : 0,
                'schedule' => $p->schedule->map(fn ($i) => ['sequence' => $i->sequence, 'due_on' => $i->due_on->toDateString(), 'amount' => $i->amount, 'paid' => $i->paid, 'state' => $i->state()])->values(),
            ]),
            'points' => $client->pointEntries()->limit(30)->get()->map(fn (ClientPoint $p) => [
                'id' => $p->id,
                'date' => $day($p->created_at),
                'points' => $p->points,
                'reason' => $p->reason,
            ]),
            'pesosPerPoint' => (float) ClinicSetting::get('points.pesos_per_point', 100),
        ]);
    }

    public function password(Request $request): RedirectResponse
    {
        /** @var Client $client */
        $client = $request->user('client');
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        if (! Hash::check($data['current_password'], (string) $client->password)) {
            return back()->withErrors(['current_password' => 'That is not your current password.']);
        }

        $client->forceFill(['password' => $data['password']])->save();
        ClinicMail::send($client->email, 'Your password was changed', [
            'The password for your client account was just changed.',
            'If this was not you, use Forgot password on the sign-in page straight away, or call the clinic.',
        ], 'Sign in', route('portal.login'), $client->first_name);

        return back()->with('success', 'Password changed.');
    }
}
