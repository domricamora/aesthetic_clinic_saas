<?php

namespace App\Http\Controllers\Site;

use App\Actions\Booking\AvailableSlots;
use App\Actions\Booking\BookAppointment;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Branch;
use App\Models\Specialist;
use App\Support\Bookable;
use App\Support\ClinicEvents;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('book', [
            // Services, packages and running promotions, each at the price it is sold for.
            'options' => Bookable::options(),
            // The day picker greys out every day a branch is closed, so it needs the hours:
            // without them every day read "Closed" and nothing could be booked.
            'branches' => Branch::where('is_active', true)->where('online_booking', true)->bookable()->orderBy('id')->get(['id', 'name', 'slug', 'address', 'city', 'phone', 'hours']),
            'specialists' => Specialist::where('is_active', true)->orderBy('sort')->with(['branches:id', 'treatments:id'])->get(['id', 'name', 'title', 'photo'])
                ->map(fn (Specialist $s) => $s->only(['id', 'name', 'title', 'photo']) + ['branch_ids' => $s->branches->pluck('id'), 'treatment_ids' => $s->treatments->pluck('id')]),
            'initial' => $request->only(['treatment', 'package', 'promotion', 'branch', 'date', 'time']),
        ]);
    }

    public function slots(Request $request, AvailableSlots $slots): JsonResponse
    {
        $data = $request->validate([
            'treatment_id' => ['required_without_all:package_id,promotion_id', 'nullable', 'integer'],
            'package_id' => ['nullable', 'integer'],
            'promotion_id' => ['nullable', 'integer'],
            'branch_id' => ['required', 'integer'],
            'specialist_id' => ['nullable', 'integer'],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today', 'before:+60 days'],
        ]);

        // Online booking switched off for the branch: no times are offered here (the desk can still book).
        $branch = Branch::where('online_booking', true)->findOrFail($data['branch_id']);
        $date = CarbonImmutable::parse($data['date']);

        return response()->json([
            'date' => $data['date'],
            'open' => AvailableSlots::hours($branch, $date) !== null,
            'slots' => $slots(
                $branch,
                Bookable::resolve($data)['treatment'],
                $date,
                empty($data['specialist_id']) ? null : Specialist::findOrFail($data['specialist_id']),
            ),
        ]);
    }

    public function store(Request $request, BookAppointment $book): RedirectResponse
    {
        $data = $request->validate([
            'treatment_id' => ['required_without_all:package_id,promotion_id', 'nullable', 'integer', 'exists:treatments,id'],
            'package_id' => ['nullable', 'integer', 'exists:packages,id'],
            'promotion_id' => ['nullable', 'integer', 'exists:promotions,id'],
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')->where('online_booking', true)],
            'specialist_id' => ['nullable', 'integer', 'exists:specialists,id'],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today', 'before:+60 days'],
            'time' => ['required', 'date_format:H:i'],
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'phone' => ['required', 'string', 'max:30', 'regex:/^[0-9+()\s-]{7,}$/'],
            'email' => ['nullable', 'email', 'max:160'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'privacy_consent' => ['accepted'],
            'marketing_consent' => ['boolean'],
        ], [
            'privacy_consent.accepted' => 'Please agree to the privacy notice so we can hold your appointment.',
            'phone.regex' => 'Enter a mobile number we can text, for example 0917 123 4567.',
        ]);

        $appointment = $book($data + ['tracking' => $request->session()->get('attribution', []), 'public' => true]);
        $appointment->load(['lead', 'treatment:id,name', 'branch:id,name']);
        ClinicEvents::fire(
            'appointment.booked',
            "Online booking: {$appointment->lead?->fullName()}",
            sprintf('%s at %s, %s. Confirm it in the diary.', $appointment->service_name ?? $appointment->treatment?->name, $appointment->branch?->name, $appointment->starts_at->format('D j M, g:i A')),
            route('admin.appointments.index', ['date' => $appointment->starts_at->toDateString()]),
            [
                'reference' => $appointment->reference,
                'status' => $appointment->status,
                'starts_at' => $appointment->starts_at->toIso8601String(),
                'treatment' => $appointment->service_name ?? $appointment->treatment?->name,
                'branch' => $appointment->branch?->name,
                'client' => $appointment->lead?->webhookPayload(),
            ],
            'appointments.view',
            $appointment->branch_id,
        );

        return to_route('book.confirmed')
            ->with('booking.confirmation_reference', $appointment->reference);
    }

    public function confirmed(Request $request): Response|RedirectResponse
    {
        $reference = $request->session()->get('booking.confirmation_reference');
        // Nothing to show (a typed URL or an expired session): the form, not a dead end.
        if (! is_string($reference) || $reference === '') {
            return to_route('book');
        }
        // A refresh shows the same confirmation; leaving the page lets it expire.
        $request->session()->keep('booking.confirmation_reference');

        $appointment = Appointment::where('reference', $reference)->with(['treatment:id,name,duration_minutes', 'branch:id,name,address,city,phone', 'specialist:id,name,title,photo', 'lead:id,first_name'])->firstOrFail();

        return Inertia::render('book-confirmed', [
            'appointment' => [
                'reference' => $appointment->reference,
                'starts_at' => $appointment->starts_at->toIso8601String(),
                'ends_at' => $appointment->ends_at->toIso8601String(),
                'status' => $appointment->status,
                'first_name' => $appointment->lead?->first_name,
                'treatment' => ($appointment->service_name || ! $appointment->treatment)
                    ? ['name' => $appointment->service_name ?? 'Service no longer offered', 'duration_minutes' => (int) $appointment->starts_at->diffInMinutes($appointment->ends_at)]
                    : $appointment->treatment->only(['name', 'duration_minutes']),
                'branch' => $appointment->branch->only(['name', 'address', 'city', 'phone']),
                'specialist' => $appointment->specialist?->only(['name', 'title', 'photo']),
            ],
        ]);
    }

    /** Move a pre-change signed confirmation link onto the clean route. */
    public function legacyConfirmed(Request $request, string $reference): RedirectResponse
    {
        return to_route('book.confirmed')
            ->with('booking.confirmation_reference', $reference);
    }
}
