<?php

use App\Models\Appointment;
use App\Models\Branch;
use App\Models\Client;
use App\Models\Treatment;
use App\Models\User;
use App\Notifications\ClinicMail;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Mail\Markdown;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

// Email (owner, 2026-10-27): bookings, cancellations and account changes are
// emailed; everyone who books becomes a client with a portal sign-in.

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    CarbonImmutable::setTestNow(CarbonImmutable::parse('next monday 08:00'));
    Notification::fake();
});

function mailBooking(array $overrides = []): array
{
    return $overrides + [
        'treatment_id' => Treatment::where('slug', 'hydra-facial')->value('id'),
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'date' => now()->toDateString(),
        'time' => '10:00',
        'first_name' => 'Ana',
        'phone' => '0917 123 4567',
        'email' => 'ana@example.com',
        'privacy_consent' => '1',
    ];
}

/** @return list<ClinicMail> */
function mailsTo(string $email): array
{
    $out = [];
    foreach (Notification::sentNotifications()[AnonymousNotifiable::class] ?? [] as $byClass) {
        foreach ($byClass[ClinicMail::class] ?? [] as $sent) {
            if (($sent['notifiable']->routes['mail'] ?? null) === $email) {
                $out[] = $sent['notification'];
            }
        }
    }

    return $out;
}

it('emails the booker, makes them a client and sends a working set-password link', function () {
    $this->post('/book', mailBooking())->assertRedirect();

    expect(collect(mailsTo('ana@example.com'))->pluck('subject')->all())
        ->toBe(['We have your booking request', 'Your '.config('clinic.name').' client account']);

    $client = Client::sole();
    expect($client->email)->toBe('ana@example.com')->and($client->portal_enabled_at)->not->toBeNull()
        ->and(Appointment::sole()->lead->client_id)->toBe($client->id);

    // The link in the welcome sets a password the portal then accepts.
    $welcome = collect(mailsTo('ana@example.com'))->firstWhere('action', 'Set your password');
    $token = basename((string) parse_url($welcome->url, PHP_URL_PATH));
    $this->post(route('portal.password.update'), ['token' => $token, 'email' => 'ana@example.com', 'password' => 'glow-up-2026', 'password_confirmation' => 'glow-up-2026'])
        ->assertRedirect(route('portal.login'));
    expect(Hash::check('glow-up-2026', $client->fresh()->password))->toBeTrue();

    // The staff who work the diary hear about it by email too.
    expect(collect(mailsTo('owner@aestheticclinic.test'))->pluck('subject')->first())->toStartWith('Online booking: Ana');
});

it('makes a phone-only booker a client without a sign-in or an email', function () {
    $this->post('/book', mailBooking(['email' => null]))->assertRedirect();

    expect(Client::sole()->phone)->not->toBeNull()
        ->and(Client::sole()->portal_enabled_at)->toBeNull()
        ->and(mailsTo('ana@example.com'))->toBe([]);
});

it('does not send a second welcome to a client who already signs in', function () {
    $this->post('/book', mailBooking())->assertRedirect();
    Notification::fake();
    $this->post('/book', mailBooking(['time' => '14:00']))->assertRedirect();

    expect(collect(mailsTo('ana@example.com'))->pluck('subject')->all())->toBe(['We have your booking request']);
});

it('emails the client when staff confirm or cancel, not for in-clinic steps', function () {
    $this->post('/book', mailBooking())->assertRedirect();
    $appointment = Appointment::sole();
    $owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    Notification::fake();

    foreach (['confirmed', 'checked_in', 'cancelled'] as $status) {
        $this->actingAs($owner)->patch(route('admin.appointments.update', $appointment), ['status' => $status])->assertRedirect();
    }

    $mails = collect(mailsTo('ana@example.com'));
    expect($mails->pluck('subject')->all())->toBe(['Your booking is confirmed', 'Your booking is cancelled'])
        ->and($mails->last()->details['Reference'])->toBe($appointment->reference)
        ->and($mails->last()->action)->toBe('Book another time');
});

it('renders the branded layout: logo, details table, button, clinic footer and a plain-text twin', function () {
    $mail = (new ClinicMail('Your booking is confirmed', ['We look forward to seeing you.'], 'Get directions', 'https://maps.example.com/x', 'Hello Ana,',
        ['Treatment' => 'Hydrafacial', 'Reference' => 'PT-TEST01'], ['To change or cancel, call us.']))->toMail(new AnonymousNotifiable);

    $html = (string) $mail->render();
    expect($html)->toContain('media/brand/email-lockup.png')
        ->toContain('class="details"')
        ->toContain('PT-TEST01')
        ->toContain('Get directions')
        ->toContain((string) config('clinic.contact.phone'))
        ->not->toContain('Laravel')
        ->not->toContain('—');

    $text = (string) app(Markdown::class)->renderText('mail.clinic', $mail->data());
    expect($text)->toContain('Reference: PT-TEST01')->not->toContain('<table');
});

it('tells clients and staff when their password or account changes, never the password itself', function () {
    $this->post('/book', mailBooking())->assertRedirect();
    $client = Client::sole();
    $client->forceFill(['password' => 'old-password-1'])->save();

    $this->actingAs($client, 'client')->put(route('portal.password.change'), [
        'current_password' => 'old-password-1', 'password' => 'new-password-2', 'password_confirmation' => 'new-password-2',
    ])->assertRedirect();
    expect(collect(mailsTo('ana@example.com'))->pluck('subject'))->toContain('Your password was changed');

    $owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    // Named: the portal request above left "client" as the default guard.
    $this->actingAs($owner, 'web')->post(route('admin.accounts.store'), [
        'name' => 'Rina Cruz', 'email' => 'rina@example.com', 'role' => 'Cashier', 'password' => 'Str0ng-pass-2026!',
    ])->assertRedirect();
    $staffMail = collect(mailsTo('rina@example.com'));
    expect($staffMail->pluck('subject')->all())->toBe(['Your '.config('clinic.name').' staff account'])
        ->and(implode(' ', $staffMail->first()->lines))->not->toContain('Str0ng-pass-2026!');
});
