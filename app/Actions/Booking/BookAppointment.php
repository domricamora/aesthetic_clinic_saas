<?php

namespace App\Actions\Booking;

use App\Models\Appointment;
use App\Models\Branch;
use App\Models\Client;
use App\Models\CrmActivity;
use App\Models\Lead;
use App\Models\Organization;
use App\Models\Specialist;
use App\Models\Treatment;
use App\Notifications\ClinicMail;
use App\Support\Bookable;
use App\Support\Phone;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * One transaction books a visit and logs it on the lead (plan.md 72). The
 * website creates a new lead; staff may book an existing lead, set the
 * status, or move an appointment (the old one is marked rescheduled and
 * gives its slot back). A booking request remains unassigned when no eligible
 * specialist is free, so clients can still request any opening-hour time.
 */
class BookAppointment
{
    public function __construct(private AvailableSlots $slots) {}

    /**
     * @param  array<string, mixed>  $data  validated input; optional lead_id, status, reschedule_id, user_id, source
     */
    public function __invoke(array $data): Appointment
    {
        $branch = Branch::whereKey($data['branch_id'])->bookable()->firstOrFail();
        // A service, or a package / promotion booked at the time of its first service.
        // A website booking can only be for what the website lists.
        $offer = Bookable::resolve($data, (bool) ($data['public'] ?? false));
        $treatment = $offer['treatment'];
        $specialist = empty($data['specialist_id']) ? null : Specialist::whereKey($data['specialist_id'])->firstOrFail();
        $start = CarbonImmutable::parse($data['date'].' '.$data['time']);
        $end = $start->addMinutes($treatment->duration_minutes);

        $taken = ValidationException::withMessages(['time' => 'That time was just taken. Please choose another slot.']);

        try {
            $appointment = DB::transaction(function () use ($data, $branch, $treatment, $offer, $specialist, $start, $end, $taken) {
                $previous = empty($data['reschedule_id']) ? null : Appointment::whereKey($data['reschedule_id'])->lockForUpdate()->firstOrFail();
                // Free the old slot first so a visit can move to an overlapping time.
                $previous?->update(['status' => 'rescheduled']);

                if (! in_array($start->format('H:i'), ($this->slots)($branch, $treatment, $start->startOfDay(), $specialist), true)) {
                    throw $taken;
                }

                $candidates = $this->slots->specialists($branch, $specialist, $treatment);
                $booked = $this->slots->booked($candidates, $start)->lockForUpdate()->get()->groupBy('specialist_id');
                $specialistId = $this->slots->freeSpecialist($candidates, $booked, $start, $end);

                $lead = $this->lead($data, $branch, $treatment, $previous);

                $appointment = Appointment::create([
                    'reference' => 'PT-'.Str::upper(Str::random(6)),
                    'lead_id' => $lead->id,
                    'branch_id' => $branch->id,
                    'treatment_id' => $treatment->exists ? $treatment->id : null,
                    'package_id' => $offer['package']?->id,
                    'promotion_id' => $offer['promotion']?->id,
                    // What the diary shows for a package or promotion.
                    'service_name' => $offer['package'] || $offer['promotion'] ? $offer['name'] : null,
                    'specialist_id' => $specialistId,
                    'starts_at' => $start,
                    'ends_at' => $end,
                    'status' => $data['status'] ?? 'pending',
                    'notes' => $data['notes'] ?? $previous?->notes,
                ]);

                CrmActivity::create([
                    'lead_id' => $lead->id,
                    'user_id' => $data['user_id'] ?? null,
                    'type' => 'booking',
                    'description' => $previous
                        ? sprintf('Moved %s to %s (%s)', $previous->reference, $start->format('D j M, g:i A'), $appointment->reference)
                        : sprintf('Booked %s at %s for %s (%s)', $offer['name'], $branch->name, $start->format('D j M, g:i A'), $appointment->reference),
                ]);

                return $appointment;
            });
        } catch (UniqueConstraintViolationException) {
            throw $taken;
        }

        $this->tell($appointment, ! empty($data['reschedule_id']));

        return $appointment;
    }

    /** The booker hears what was booked; a new booker also becomes a client. */
    private function tell(Appointment $appointment, bool $moved): void
    {
        $lead = $appointment->lead;
        [$subject, $intro] = match (true) {
            $moved => ['Your visit has moved', 'Your appointment is now at the time below.'],
            $appointment->status === 'confirmed' => ['Your booking is confirmed', 'We look forward to seeing you.'],
            default => ['We have your booking request', 'We confirm by SMS within the hour during clinic hours.'],
        };
        ClinicMail::booking($appointment, $subject, $intro);

        if ($lead && ! $moved) {
            $this->welcome($lead, $appointment->branch_id);
        }
    }

    /**
     * Everyone who books is a client (owner, 2026-10-27). One with an email
     * and no portal sign-in yet gets access by a set-password link; the
     * password itself is never emailed. A sign-in staff switched off stays off.
     */
    private function welcome(Lead $lead, int $branchId): void
    {
        $client = Client::forSale(null, $lead, null, null, $branchId);
        if (! $client || $client->password !== null || blank($client->email)) {
            return;
        }

        $client->forceFill(['password' => Str::random(40), 'portal_enabled_at' => now()])->save();
        $token = Password::broker('clients')->createToken($client);

        ClinicMail::send($client->email, 'Your '.config('clinic.name').' client account', [
            'Thank you for booking with us. You now have a client account where you can see your appointments, treatments, payments and points.',
            "Sign in with this email address ({$client->email}) or your mobile number.",
            'Set your password with the button below. The link works for 24 hours; after that, use Forgot password on the sign-in page.',
        ], 'Set your password', route('portal.password.reset', ['token' => $token, 'email' => $client->email]), $client->first_name);
    }

    /** @param array<string, mixed> $data */
    private function lead(array $data, Branch $branch, Treatment $treatment, ?Appointment $previous): Lead
    {
        $leadId = $data['lead_id'] ?? $previous?->lead_id;

        if ($leadId) {
            $lead = Lead::whereKey($leadId)->firstOrFail();
            if (in_array($lead->stage, ['new', 'contacted'], true)) {
                $lead->update(['stage' => 'consultation_booked']);
            }

            return $lead;
        }

        // A returning walk-in is matched by phone; the client row keeps the
        // organisation-unique phone index. If the person already exists, their
        // open lead (if any) becomes the appointment owner.
        if (! empty($data['phone'])) {
            $matched = Client::where('organization_id', Organization::current()?->id)
                ->where('phone', Phone::normalize($data['phone']))
                ->first();

            if ($matched) {
                $lead = $matched->leads()
                    ->where('phone', $data['phone'])
                    ->whereNull('client_id')
                    ->whereIn('stage', ['new', 'contacted', 'consultation_booked'])
                    ->orderBy('id')
                    ->first();

                if ($lead) {
                    if (in_array($lead->stage, ['new', 'contacted'], true)) {
                        $lead->update(['stage' => 'consultation_booked']);
                    }

                    return $lead;
                }

                // No open lead: create one tied to the existing client.
                $lead = Lead::create([
                    'first_name' => $data['first_name'],
                    'last_name' => $data['last_name'] ?? null,
                    'email' => $data['email'] ?? null,
                    'phone' => $data['phone'],
                    'source' => $data['source'] ?? 'walk_in',
                    'stage' => 'consultation_booked',
                    'form' => isset($data['user_id']) ? 'admin' : 'booking',
                    'treatment_id' => $treatment->exists ? $treatment->id : null,
                    'branch_id' => $branch->id,
                    'message' => $data['notes'] ?? null,
                    // The request value is a checkbox flag, while this field
                    // records when consent was given.
                    'privacy_consent_at' => empty($data['privacy_consent']) ? null : now(),
                    'marketing_consent' => (bool) ($data['marketing_consent'] ?? false),
                ] + ($data['tracking'] ?? []));

                return $lead;
            }
        }

        return Lead::create([
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'],
            'source' => $data['source'] ?? 'website',
            'stage' => 'consultation_booked',
            'form' => isset($data['user_id']) ? 'admin' : 'booking',
            'treatment_id' => $treatment->exists ? $treatment->id : null,
            'branch_id' => $branch->id,
            'message' => $data['notes'] ?? null,
            'privacy_consent_at' => empty($data['privacy_consent']) ? null : now(),
            'marketing_consent' => (bool) ($data['marketing_consent'] ?? false),
        ] + ($data['tracking'] ?? []));
    }
}
