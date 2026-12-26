<?php

use App\Actions\Inventory\ManageStock;
use App\Models\Branch;
use App\Models\Client;
use App\Models\ClientSession;
use App\Models\Employee;
use App\Models\Package;
use App\Models\PaymentPlan;
use App\Models\Payslip;
use App\Models\Product;
use App\Models\ProductStock;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\StaffVoucher;
use App\Models\Treatment;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    $this->desk = User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
    $this->owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    $this->cebu = Branch::where('slug', 'cebu')->firstOrFail();

    // A drip with a one-vial recipe, a vial on the shelf, and a 3-session package of it plus one take-home serum.
    $this->vial = Product::create(['name' => 'Platinum vial', 'slug' => 'platinum-vial', 'price' => 0, 'cost' => 400, 'is_active' => true]);
    $this->serum = Product::create(['name' => 'Take-home serum', 'slug' => 'take-home-serum', 'price' => 900, 'cost' => 300, 'is_active' => true]);
    app(ManageStock::class)->receive($this->vial, $this->cebu, ['quantity' => 10], $this->owner);
    app(ManageStock::class)->receive($this->serum, $this->cebu, ['quantity' => 5], $this->owner);
    $this->drip = Treatment::where('slug', 'platinum-drip')->firstOrFail();
    $this->drip->products()->sync([$this->vial->id => ['quantity' => 1]]);

    $this->package = Package::create(['name' => 'Platinum trio', 'slug' => 'platinum-trio', 'price' => 9000, 'is_active' => true, 'payment_option' => 'installment', 'max_installments' => 3, 'min_down_percent' => 30, 'valid_days' => 180]);
    $this->package->items()->create(['kind' => 'service', 'treatment_id' => $this->drip->id, 'quantity' => 3]);
    $this->package->items()->create(['kind' => 'product', 'product_id' => $this->serum->id, 'quantity' => 1]);
});

function onShelf(Product $product): int
{
    return (int) ProductStock::where('product_id', $product->id)->where('branch_id', Branch::where('slug', 'cebu')->value('id'))->value('on_hand');
}

/** @return array<string, mixed> */
function sell(array $items, array $extra = []): array
{
    return array_merge([
        'branch_id' => Branch::where('slug', 'cebu')->value('id'),
        'items' => $items,
        'discount_type' => 'none',
        'method' => 'cash',
        'client_name' => 'Ana Reyes',
        'client_phone' => '0917 555 0101',
    ], $extra);
}

it('sells a package: the serum leaves the shelf now, the drips go on the client as sessions', function () {
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]]))
        ->assertSessionHasNoErrors();

    $session = ClientSession::sole();
    expect(Sale::sole()->total)->toBe(9000.0)
        ->and(onShelf($this->serum))->toBe(4)
        ->and(onShelf($this->vial))->toBe(10) // the drips' vials are used when each session is given
        ->and($session->total)->toBe(3)
        ->and($session->client->phone)->toBe('+639175550101')
        ->and($session->expires_on->toDateString())->toBe(now()->addDays(180)->toDateString());
});

it('will not sell sessions to nobody', function () {
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]], ['client_name' => null, 'client_phone' => null]))
        ->assertSessionHasErrors('client');
    expect(Sale::count())->toBe(0);
});

it('uses a prepaid session: the recipe comes off the shelf and the cost reaches the books', function () {
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]]));
    $session = ClientSession::sole();

    $this->actingAs($this->desk)->post(route('admin.clients.sessions.redeem', ['client' => $session->client_id, 'session' => $session->id]), [
        'branch_id' => $this->cebu->id, 'quantity' => 2,
    ])->assertSessionHasNoErrors();

    expect($session->fresh()->remaining())->toBe(1)
        ->and(onShelf($this->vial))->toBe(8)
        ->and($session->redemptions()->sole()->cost)->toBe(800.0);
    $this->assertDatabaseHas('journal_entries', ['source_type' => 'session_use']);

    $this->actingAs($this->desk)->post(route('admin.clients.sessions.redeem', ['client' => $session->client_id, 'session' => $session->id]), [
        'branch_id' => $this->cebu->id, 'quantity' => 2,
    ])->assertSessionHasErrors('quantity');
});

it('sells a promotion at its advertised price, and refuses one that has ended or is full', function () {
    $promo = Promotion::create(['title' => 'Drip day', 'slug' => 'drip-day', 'summary' => 'Drip day', 'discount_type' => 'percent', 'discount_value' => 10, 'is_active' => true, 'max_participants' => 1]);
    $promo->items()->create(['kind' => 'service', 'treatment_id' => $this->drip->id, 'quantity' => 1]);

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'promotion', 'id' => $promo->id, 'quantity' => 1]]))
        ->assertSessionHasNoErrors();
    expect(Sale::sole()->total)->toBe(round($this->drip->price * 0.9, 2))
        ->and($promo->participants())->toBe(1);

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'promotion', 'id' => $promo->id, 'quantity' => 1]]))
        ->assertSessionHasErrors('items');

    $promo->update(['max_participants' => null, 'ends_on' => now()->subDay()->toDateString()]);
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'promotion', 'id' => $promo->id, 'quantity' => 1]]))
        ->assertSessionHasErrors('items');
});

it('lets only roles with pos.price_override change a price or add a custom line', function () {
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1, 'price' => 100]]))
        ->assertSessionHasErrors('items');

    $manager = User::factory()->create(['organization_id' => $this->owner->organization_id]);
    $manager->assignRole('Clinic Manager');

    $this->actingAs($manager)->post(route('admin.pos.store'), sell([
        ['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1, 'price' => 2500],
        ['kind' => 'custom', 'id' => null, 'quantity' => 1, 'price' => 300, 'description' => 'Extra vitamin push'],
    ]))->assertSessionHasNoErrors();

    $sale = Sale::sole();
    expect($sale->total)->toBe(2800.0)
        ->and($sale->items->firstWhere('kind', 'service')->list_price)->toBe((float) $this->drip->currentPrice())
        ->and($sale->items->firstWhere('kind', 'custom')->description)->toBe('Extra vitamin push');
    $this->assertDatabaseHas('audit_logs', ['action' => 'sale.price_override']);
});

it('keeps discounts from a role without pos.discount', function () {
    Role::findByName('Receptionist')->revokePermissionTo('pos.discount');

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]], ['discount_type' => 'percent', 'discount_value' => 5]))
        ->assertSessionHasErrors('discount_value');
});

it('puts a package on installments within its terms, and pays them off in order', function () {
    $plan = ['type' => 'installment', 'installments' => 3, 'frequency' => 'monthly', 'first_due_on' => now()->addMonth()->toDateString()];

    // Too many installments, then too small a down payment.
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]], ['amount' => 3000, 'plan' => ['installments' => 6] + $plan]))
        ->assertSessionHasErrors('plan');
    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]], ['amount' => 1000, 'plan' => $plan]))
        ->assertSessionHasErrors('plan');

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]], ['amount' => 3000, 'plan' => $plan]))
        ->assertSessionHasNoErrors();

    $sale = Sale::sole();
    $model = PaymentPlan::sole();
    expect($sale->status)->toBe('partial')
        ->and($model->schedule->pluck('amount')->all())->toBe([2000.0, 2000.0, 2000.0]);

    $this->actingAs($this->desk)->post(route('admin.pos.sales.collect', $sale), ['amount' => 2500, 'method' => 'cash'])->assertSessionHasNoErrors();
    $schedule = $model->fresh()->schedule;
    expect($schedule[0]->state())->toBe('paid')->and($schedule[1]->paid)->toBe(500.0);

    $this->actingAs($this->desk)->post(route('admin.pos.sales.collect', $sale), ['amount' => 3500, 'method' => 'cash'])->assertSessionHasNoErrors();
    expect($model->fresh()->status)->toBe('completed')->and($sale->fresh()->status)->toBe('paid');
    $this->assertDatabaseHas('journal_entries', ['source_type' => 'pos_payment']);
});

it('refuses a plan on a service alone unless the role may offer plans on anything', function () {
    $plan = ['type' => 'deferred', 'first_due_on' => now()->addWeek()->toDateString()];

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]], ['amount' => 0, 'plan' => $plan]))
        ->assertSessionHasErrors('plan');

    $this->actingAs($this->owner)->post(route('admin.pos.store'), sell([['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]], ['amount' => 0, 'plan' => $plan]))
        ->assertSessionHasNoErrors();
    expect(PaymentPlan::sole()->type)->toBe('deferred')->and(Sale::sole()->status)->toBe('unpaid');
});

it('shows an overdue installment on the payment plans screen', function () {
    $this->actingAs($this->owner)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]], [
        'amount' => 3000, 'plan' => ['type' => 'installment', 'installments' => 2, 'frequency' => 'monthly', 'first_due_on' => now()->addDay()->toDateString()],
    ]))->assertSessionHasNoErrors();
    PaymentPlan::sole()->schedule()->first()->update(['due_on' => now()->subDays(3)->toDateString()]);

    $this->actingAs($this->owner)->get(route('admin.payment-plans.index', ['view' => 'overdue']))->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/payment-plans/index')
            ->has('plans.data', 1)
            ->where('plans.data.0.overdue', 3000)
            ->where('summary.clients_late', 1));
});

it('closes the sessions of a sale refunded in full', function () {
    $this->actingAs($this->owner)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]]));
    $sale = Sale::sole();

    $this->actingAs($this->owner)->post(route('admin.pos.sales.refund', $sale), ['amount' => 9000, 'method' => 'cash', 'reason' => 'Changed her mind'])
        ->assertSessionHasNoErrors();

    expect(ClientSession::sole()->remaining())->toBe(0)->and(Client::sole()->points)->toBe(0);
});

it('sells a multi-session service as a course: today given, the rest tracked', function () {
    $this->drip->update(['sessions' => 6]);

    $this->actingAs($this->desk)->post(route('admin.pos.store'), sell([['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]]))
        ->assertSessionHasNoErrors();

    $course = ClientSession::sole();
    expect($course->total)->toBe(6)->and($course->used)->toBe(1)->and($course->redemptions()->count())->toBe(1)
        ->and(onShelf($this->vial))->toBe(9);

    $this->actingAs($this->desk)->get(route('admin.sessions.index'))->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/sessions/index')->has('sessions.data', 1)->where('sessions.data.0.remaining', 5)->where('left', 5));
});

it('saves the number of sessions on a service', function () {
    $this->actingAs($this->owner)->patch(route('admin.catalog.services.update', $this->drip), [
        'name' => $this->drip->name, 'summary' => 'x', 'description' => 'x', 'duration_minutes' => 45, 'sessions' => 4,
        'price' => $this->drip->price, 'treatment_category_id' => $this->drip->treatment_category_id,
    ])->assertSessionHasNoErrors();

    expect($this->drip->fresh()->sessions)->toBe(4);
});

it('records who gave a session and pays their voucher with the next pay run', function () {
    $this->actingAs($this->owner)->post(route('admin.pos.store'), sell([['kind' => 'package', 'id' => $this->package->id, 'quantity' => 1]]));
    $session = ClientSession::sole();
    $nurse = Employee::active()->firstOrFail();

    $this->actingAs($this->owner)->post(route('admin.clients.sessions.redeem', ['client' => $session->client_id, 'session' => $session->id]), [
        'branch_id' => $this->cebu->id, 'quantity' => 1, 'employee_id' => $nurse->id, 'started_at' => '10:00', 'ended_at' => '10:45',
        'add_ons' => 'Vitamin C push', 'requests' => 'Low music', 'voucher_kind' => 'percent', 'voucher_rate' => 10,
    ])->assertSessionHasNoErrors();

    $voucher = StaffVoucher::sole();
    // 10% of one of three sessions sold at 9,000.
    expect($voucher->amount)->toBe(300.0)->and($voucher->status)->toBe('open');

    $this->actingAs($this->owner)->get(route('admin.sessions.log'))->assertOk()
        ->assertInertia(fn ($page) => $page->where('rows.data.0.add_ons', 'Vitamin C push')->where('rows.data.0.voucher', 300));

    $this->actingAs($this->owner)->post(route('admin.payroll.store'), [
        'label' => 'Test run', 'period_start' => now()->startOfMonth()->toDateString(), 'period_end' => now()->endOfMonth()->toDateString(), 'paid_on' => now()->endOfMonth()->toDateString(),
    ])->assertRedirect();

    $payslip = Payslip::where('employee_id', $nurse->id)->sole();
    expect($payslip->commission)->toBeGreaterThanOrEqual(300.0)->and($voucher->fresh()->status)->toBe('scheduled');
});
