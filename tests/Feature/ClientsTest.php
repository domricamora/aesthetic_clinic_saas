<?php

use App\Models\Branch;
use App\Models\Client;
use App\Models\Lead;
use App\Models\Sale;
use App\Models\Treatment;
use App\Models\User;
use App\Support\Phone;
use Database\Seeders\DatabaseSeeder;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    $this->desk = User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
    $this->owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    $this->service = Treatment::where('is_active', true)->where('price', '>', 0)->orderBy('price')->firstOrFail();
    $this->cebu = Branch::where('slug', 'cebu')->value('id');
});

it('spells every phone number one way', function () {
    expect(Phone::normalize('0917 123 4567'))->toBe('+639171234567')
        ->and(Phone::normalize('+63 917-123-4567'))->toBe('+639171234567')
        ->and(Phone::normalize('9171234567'))->toBe('+639171234567')
        ->and(Phone::normalize(''))->toBeNull();
});

it('makes a client from a lead on their first purchase and awards points on what is paid', function () {
    $lead = Lead::create(['first_name' => 'Ana', 'last_name' => 'Reyes', 'phone' => '0917 555 0101', 'source' => 'walk_in', 'form' => 'admin', 'stage' => 'new']);

    $this->actingAs($this->desk)->post(route('admin.pos.store'), [
        'branch_id' => $this->cebu,
        'items' => [['kind' => 'service', 'id' => $this->service->id, 'quantity' => 1]],
        'discount_type' => 'none',
        'method' => 'cash',
        'lead_id' => $lead->id,
    ])->assertSessionHasNoErrors();

    $client = Client::sole();
    $sale = Sale::sole();
    expect($client->phone)->toBe('+639175550101')
        ->and($lead->fresh()->client_id)->toBe($client->id)
        ->and($sale->client_id)->toBe($client->id)
        ->and($client->points)->toBe((int) floor($sale->amount_paid / 100));
});

it('finds the same walk-in again by mobile, however it is typed', function () {
    foreach (['0917 555 0202', '+63 917 555 0202'] as $phone) {
        $this->actingAs($this->desk)->post(route('admin.pos.store'), [
            'branch_id' => $this->cebu,
            'items' => [['kind' => 'service', 'id' => $this->service->id, 'quantity' => 1]],
            'discount_type' => 'none',
            'method' => 'cash',
            'client_name' => 'Bea Cruz',
            'client_phone' => $phone,
        ])->assertSessionHasNoErrors();
    }

    expect(Client::count())->toBe(1)->and(Client::sole()->sales()->count())->toBe(2);
});

it('refuses a second client with the same mobile', function () {
    Client::create(['first_name' => 'Cara', 'phone' => '09175550303']);

    $this->actingAs($this->desk)->post(route('admin.clients.store'), ['first_name' => 'Dina', 'phone' => '0917 555 0303'])
        ->assertSessionHasErrors('phone');
});

it('needs a mobile or an email', function () {
    $this->actingAs($this->desk)->post(route('admin.clients.store'), ['first_name' => 'Eve'])
        ->assertSessionHasErrors('phone');
});

it('shows the profile, with money only to till users', function () {
    $client = Client::create(['first_name' => 'Fe', 'phone' => '09175550404']);

    $this->actingAs($this->desk)->get(route('admin.clients.show', $client))->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/clients/show')->where('stats.paid', 0));

    $nurse = User::factory()->create(['organization_id' => $this->owner->organization_id]);
    $nurse->assignRole('Nurse');
    $this->actingAs($nurse)->get(route('admin.clients.show', $client))->assertOk()
        ->assertInertia(fn ($page) => $page->where('stats.paid', null)->where('payments', []));
});

it('keeps points from the desk unless the role may adjust them', function () {
    $client = Client::create(['first_name' => 'Gia', 'phone' => '09175550505']);

    $this->actingAs($this->desk)->post(route('admin.clients.points', $client), ['points' => 50, 'reason' => 'Birthday'])->assertForbidden();

    $this->actingAs($this->owner)->post(route('admin.clients.points', $client), ['points' => 50, 'reason' => 'Birthday'])->assertSessionHasNoErrors();
    $this->actingAs($this->owner)->post(route('admin.clients.points', $client), ['points' => -80, 'reason' => 'Correction'])->assertSessionHasNoErrors();

    expect($client->fresh()->points)->toBe(0);
});

it('switches portal sign-in on with a password shown once', function () {
    $client = Client::create(['first_name' => 'Hana', 'email' => 'hana@example.com']);

    $this->actingAs($this->desk)->post(route('admin.clients.portal', $client), ['enabled' => true, 'password' => 'first-pass-1'])
        ->assertSessionHas('success');

    expect($client->fresh()->hasPortal())->toBeTrue();
});

it('lets the Super Admin take client access away from a role', function () {
    Role::findByName('Receptionist')->revokePermissionTo('clients.view');

    $this->actingAs($this->desk)->get(route('admin.clients.index'))->assertForbidden();
});
