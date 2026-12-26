<?php

use App\Models\Appointment;
use App\Models\Branch;
use App\Models\Client;
use App\Models\CrmActivity;
use App\Models\Lead;
use App\Models\Treatment;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\URL;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    // A Monday well inside the booking window, before opening hours.
    CarbonImmutable::setTestNow(CarbonImmutable::parse('next monday 08:00'));
});

function booking(array $overrides = []): array
{
    return $overrides + [
        'treatment_id' => Treatment::where('slug', 'hydra-facial')->value('id'),
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'date' => now()->toDateString(),
        'time' => '10:00',
        'first_name' => 'Ana',
        'phone' => '0917 123 4567',
        'privacy_consent' => '1',
    ];
}

it('renders the public pages', function () {
    $this->get('/')->assertOk();
    $this->get('/treatments')->assertOk();
    $this->get('/treatments/hydra-facial')->assertOk();
    $this->get('/book')->assertOk();
});

it('gives the booking page each branch\'s opening hours, so its days can be picked', function () {
    $this->get('/book')->assertInertia(fn ($page) => $page->component('book')
        ->where('branches', fn ($branches) => collect($branches)->every(
            fn ($b) => is_array($b['hours'] ?? null) && count($b['hours']) === 7,
        )));
});

it('lists open slots for a day', function () {
    $this->getJson('/book/slots?'.http_build_query([
        'treatment_id' => booking()['treatment_id'],
        'branch_id' => booking()['branch_id'],
        'date' => now()->toDateString(),
    ]))->assertOk()->assertJsonPath('slots.0', '10:00');
});

it('offers opening-hour times and keeps a booking unassigned when no staff is available', function () {
    $branch = Branch::where('slug', 'cebu')->firstOrFail();
    $branch->specialists()->update(['is_active' => false]);

    $this->getJson('/book/slots?'.http_build_query([
        'treatment_id' => booking()['treatment_id'],
        'branch_id' => $branch->id,
        'date' => now()->toDateString(),
    ]))->assertOk()->assertJsonPath('slots.0', '10:00');

    $this->post('/book', booking(['branch_id' => $branch->id]))->assertRedirect()->assertSessionHasNoErrors();

    expect(Appointment::sole()->specialist_id)->toBeNull();
});

it('creates a lead, an appointment and a CRM activity from one booking', function () {
    $response = $this->post('/book', booking())->assertRedirect(route('book.confirmed'));

    $appointment = Appointment::sole();
    expect($appointment->status)->toBe('pending')
        ->and($appointment->starts_at->format('H:i'))->toBe('10:00')
        ->and(Lead::sole()->stage)->toBe('consultation_booked')
        ->and(CrmActivity::where('lead_id', Lead::sole()->id)->where('type', 'booking')->exists())->toBeTrue();

    $this->get($response->headers->get('Location'))->assertOk()
        ->assertInertia(fn ($page) => $page->component('book-confirmed')
            ->where('appointment.reference', $appointment->reference));
});

it('moves a valid legacy confirmation link to the clean confirmation URL', function () {
    $this->post('/book', booking())->assertRedirect();
    $appointment = Appointment::sole();
    $legacy = URL::temporarySignedRoute('book.confirmed.legacy', now()->addDay(), ['reference' => $appointment->reference]);

    $response = $this->get($legacy)->assertRedirect(route('book.confirmed'));

    $this->get($response->headers->get('Location'))->assertOk()
        ->assertInertia(fn ($page) => $page->component('book-confirmed')
            ->where('appointment.reference', $appointment->reference));
});

it('shows the confirmation again on a refresh', function () {
    $response = $this->post('/book', booking())->assertRedirect(route('book.confirmed'));
    $reference = Appointment::sole()->reference;

    $this->get($response->headers->get('Location'))->assertOk();
    $this->get(route('book.confirmed'))->assertOk()
        ->assertInertia(fn ($page) => $page->component('book-confirmed')->where('appointment.reference', $reference));
});

it('sends a visit with no booking to show back to the booking form', function () {
    $this->get(route('book.confirmed'))->assertRedirect(route('book'));
});

it('records consent as a timestamp when a returning client books', function () {
    Client::create([
        'first_name' => 'Ana',
        'phone' => booking()['phone'],
        'branch_id' => booking()['branch_id'],
    ]);

    $this->post('/book', booking())->assertRedirect()->assertSessionHasNoErrors();

    expect(Lead::sole()->privacy_consent_at)->not->toBeNull();
});

it('keeps an overflow booking unassigned instead of hiding its time', function () {
    // The same slot is assigned once per Cebu doctor; further requests wait
    // for the desk to assign a specialist.
    $doctors = Branch::where('slug', 'cebu')->firstOrFail()->specialists()->where('is_active', true)->count();
    foreach (range(1, $doctors) as $i) {
        $this->post('/book', booking(['first_name' => "Client $i"]))->assertRedirect()->assertSessionHasNoErrors();
    }
    $this->post('/book', booking(['first_name' => 'One too many']))->assertRedirect()->assertSessionHasNoErrors();

    expect(Appointment::count())->toBe($doctors + 1)
        ->and(Appointment::whereNull('specialist_id')->count())->toBe(1)
        ->and(Appointment::whereNotNull('specialist_id')->pluck('specialist_id')->unique())->toHaveCount($doctors);
});

it('requires privacy consent', function () {
    $this->post('/book', booking(['privacy_consent' => null]))->assertSessionHasErrors('privacy_consent');
    expect(Appointment::count())->toBe(0);
});

it('keeps a branch that has not opened out of booking', function () {
    $alabang = Branch::where('slug', 'alabang')->firstOrFail();
    $alabang->update(['opens_on' => now()->addMonth()->toDateString()]);

    $this->get('/book')->assertInertia(fn ($page) => $page->where('branches', fn ($branches) => collect($branches)->pluck('slug')->doesntContain('alabang')));
    $this->post('/book', booking(['branch_id' => $alabang->id]))->assertNotFound();
    expect(Appointment::count())->toBe(0);
});
