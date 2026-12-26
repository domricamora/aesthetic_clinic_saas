<?php

namespace App\Actions\Pos;

use App\Actions\Accounting\PostEntry;
use App\Models\Branch;
use App\Models\ClientSession;
use App\Models\SessionRedemption;
use App\Models\StaffVoucher;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Uses one (or more) of a client's prepaid sessions: the service's recipe
 * comes off the shelf of the branch giving it, short stock is recorded rather
 * than refused (the treatment has been given), and the recipe's cost goes to
 * the books as cost of services, the way a service sold outright does.
 */
class RedeemSession
{
    public function __construct(
        private readonly RingUpSale $till,
        private readonly PostEntry $entries,
    ) {}

    /**
     * @param  array<string, mixed>  $details  employee_id (attending), started_at, ended_at, add_ons,
     *                                         requests, and an optional voucher [kind, rate] for the attending staff
     */
    public function __invoke(ClientSession $session, Branch $branch, User $user, int $quantity = 1, ?int $specialistId = null, ?int $appointmentId = null, ?string $note = null, array $details = []): SessionRedemption
    {
        $redemption = DB::transaction(function () use ($session, $branch, $user, $quantity, $specialistId, $appointmentId, $note, $details) {
            $locked = ClientSession::whereKey($session->id)->lockForUpdate()->firstOrFail();

            if ($locked->isExpired()) {
                throw ValidationException::withMessages(['session' => "These sessions expired on {$locked->expires_on->format('j M Y')}."]);
            }
            if ($locked->remaining() < $quantity) {
                throw ValidationException::withMessages(['session' => $locked->remaining() === 0 ? 'No sessions left.' : "Only {$locked->remaining()} left."]);
            }

            $treatment = $locked->treatment()->with('products')->first();
            $reference = 'SES-'.$locked->id;
            $shortfall = $treatment ? $this->till->useRecipe($treatment, $quantity, $branch, $reference, $user) : [];

            $locked->increment('used', $quantity);

            return SessionRedemption::create([
                'client_session_id' => $locked->id,
                'branch_id' => $branch->id,
                'user_id' => $user->id,
                'specialist_id' => $specialistId,
                'appointment_id' => $appointmentId,
                'quantity' => $quantity,
                'cost' => $treatment ? round($treatment->recipeCost() * $quantity, 2) : 0,
                'stock_shortfall' => $shortfall ?: null,
                'note' => $note,
                'redeemed_at' => now(),
                'employee_id' => $details['employee_id'] ?? null,
                'started_at' => $details['started_at'] ?? null,
                'ended_at' => $details['ended_at'] ?? null,
                'add_ons' => $details['add_ons'] ?? null,
                'requests' => $details['requests'] ?? null,
            ]);
        });

        // Optional commission for whoever gave it: pesos, or a percent of what the sessions were sold for.
        $voucher = $details['voucher'] ?? null;
        if ($voucher && ! empty($details['employee_id'])) {
            $item = $session->saleItem;
            $basis = $item && $session->total > 0 ? round((float) $item->line_total / $session->total * $quantity, 2) : null;
            StaffVoucher::create([
                'employee_id' => $details['employee_id'],
                'session_redemption_id' => $redemption->id,
                'kind' => $voucher['kind'],
                'rate' => (float) $voucher['rate'],
                'basis' => $basis,
                'amount' => StaffVoucher::amountFor($voucher['kind'], (float) $voucher['rate'], $basis),
                'reason' => mb_substr('Session: '.$session->name, 0, 160),
                'status' => 'open',
                'user_id' => $user->id,
            ]);
        }

        if ($redemption->cost > 0.01) {
            try {
                ($this->entries)([
                    ['account' => '5000', 'debit' => $redemption->cost, 'memo' => 'Session used: '.$session->name],
                    ['account' => '1300', 'credit' => $redemption->cost, 'memo' => 'Stock used in a prepaid session'],
                ], ['entry_date' => now()->toDateString(), 'memo' => 'Prepaid session '.$session->name, 'source_type' => 'session_use', 'source_id' => (string) $redemption->id], $user);
            } catch (ValidationException) {
                // A closed month: the session stands; the note says why the books do not show it.
                $redemption->update(['note' => trim(($redemption->note ?? '').' Not posted to the books (closed period).')]);
            }
        }

        return $redemption;
    }
}
