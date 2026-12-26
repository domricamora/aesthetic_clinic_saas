<?php

use App\Models\Appointment;
use App\Models\Branch;
use App\Models\Package;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Treatment;
use App\Models\TreatmentCategory;
use App\Models\User;
use App\Support\OfferingsConversion;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    $this->owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
    $this->drip = Treatment::where('slug', 'platinum-drip')->firstOrFail();
});

/** @return array<string, mixed> */
function packagePayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Platinum Drip: 3 sessions',
        'price' => 8000,
        'is_active' => true,
        'is_public' => true,
        'payment_option' => 'none',
        'items' => [['kind' => 'service', 'id' => Treatment::where('slug', 'platinum-drip')->value('id'), 'quantity' => 3]],
        'staff' => [],
    ], $overrides);
}

it('sorted the old flyers into packages and promotions', function () {
    // 20 flyers: 15 became packages only, 4 promotions only, 1 both.
    expect(Promotion::count())->toBe(count(array_filter(OfferingsConversion::MAP, fn ($m) => isset($m['promotion']))))
        ->and(Package::where('slug', 'gluta-drip-gold-10-plus-3')->sole()->items->sole()->quantity)->toBe(13)
        ->and(Promotion::where('slug', '12d-hifu-20-off')->sole()->discount_type)->toBe('percent')
        ->and(Package::where('slug', '90-day-body-slim-down')->sole()->compare_at_price)->toBe(60000.0);

    // Running it again changes nothing.
    $before = Package::count();
    OfferingsConversion::run();
    expect(Package::count())->toBe($before);
});

it('adds a package with services and a product, priced and with staff left blank', function () {
    $product = Product::create(['name' => 'Aftercare serum', 'slug' => 'aftercare-serum', 'price' => 900, 'cost' => 300, 'is_active' => true]);

    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload([
        'items' => [
            ['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 2],
            ['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1],
            ['kind' => 'product', 'id' => $product->id, 'quantity' => 1],
        ],
    ]))->assertSessionHasNoErrors();

    $package = Package::where('name', 'Platinum Drip: 3 sessions')->sole();
    // The same service twice is one line.
    expect($package->items)->toHaveCount(2)
        ->and($package->items->firstWhere('kind', 'service')->quantity)->toBe(3)
        ->and($package->specialists)->toHaveCount(0);
});

it('refuses a package with no price or an item from nowhere, but takes one with nothing in it yet', function () {
    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload(['name' => 'Empty for now', 'items' => []]))
        ->assertSessionHasNoErrors();
    expect(Package::where('name', 'Empty for now')->sole()->items)->toHaveCount(0);
    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload(['price' => 0]))
        ->assertSessionHasErrors('price');
    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload(['items' => [['kind' => 'product', 'id' => 999999, 'quantity' => 1]]]))
        ->assertSessionHasErrors('items.0.id');
    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload(['payment_option' => 'installment']))
        ->assertSessionHasErrors('max_installments');
});

it('prices a promotion from its items and its discount', function () {
    $package = Package::where('slug', 'platinum-drip-5-plus-1')->sole();

    $this->actingAs($this->owner)->post(route('admin.offerings.promotions.store'), [
        'title' => 'Platinum weekend',
        'summary' => 'The 5+1 and one more drip, 10% off.',
        'discount_type' => 'percent',
        'discount_value' => 10,
        'is_active' => true,
        'is_public' => true,
        'payment_option' => 'none',
        'items' => [['kind' => 'package', 'id' => $package->id, 'quantity' => 1], ['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]],
        'staff' => [],
    ])->assertSessionHasNoErrors();

    $promotion = Promotion::where('title', 'Platinum weekend')->sole();
    expect($promotion->price())->toBe(round(($package->price + $this->drip->price) * 0.9, 2))
        ->and($promotion->state())->toBe('running');
});

it('keeps dates in order, a percent at 100 or less, and runs open ended without dates', function () {
    $base = [
        'title' => 'Test', 'summary' => 'Test', 'discount_type' => 'percent', 'discount_value' => 10,
        'is_active' => true, 'is_public' => true, 'payment_option' => 'none', 'staff' => [],
        'items' => [['kind' => 'service', 'id' => $this->drip->id, 'quantity' => 1]],
    ];

    $this->actingAs($this->owner)->post(route('admin.offerings.promotions.store'), $base + ['starts_on' => '2026-12-10', 'ends_on' => '2026-12-01'])
        ->assertSessionHasErrors('ends_on');
    $this->actingAs($this->owner)->post(route('admin.offerings.promotions.store'), ['discount_value' => 120] + $base)
        ->assertSessionHasErrors('discount_value');
    $this->actingAs($this->owner)->post(route('admin.offerings.promotions.store'), $base)->assertSessionHasNoErrors();

    expect(Promotion::where('title', 'Test')->sole()->state())->toBe('running');
});

it('shows a promotion as full once its places are taken, and as ended after its last day', function () {
    $promotion = Promotion::where('slug', 'thermage-20-off')->sole();
    $promotion->update(['max_participants' => 1]);
    expect($promotion->state(1))->toBe('full');

    $promotion->update(['max_participants' => null, 'ends_on' => now()->subDay()->toDateString()]);
    expect($promotion->fresh()->state())->toBe('ended');
});

it('lists all four kinds on the Offerings screen', function () {
    $this->actingAs($this->owner)->get(route('admin.catalog.index', ['tab' => 'packages']))->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/catalog/index')
            ->where('tab', 'packages')
            ->has('packages', Package::count())
            ->has('promotions', Promotion::count()));
});

it('keeps package editing from roles without offerings.edit', function () {
    $nurse = User::factory()->create(['organization_id' => $this->owner->organization_id]);
    $nurse->assignRole('Nurse');

    $this->actingAs($nurse)->patch(route('admin.offerings.packages.update', Package::first()), packagePayload())->assertForbidden();
});

it('lets the Super Admin save offerings and a product with no category', function () {
    $admin = User::where('email', 'admin@aestheticclinic.test')->firstOrFail();

    $this->actingAs($admin)->post(route('admin.offerings.packages.store'), packagePayload(['name' => 'Admin package']))->assertSessionHasNoErrors();
    $this->actingAs($admin)->patch(route('admin.offerings.packages.update', Package::where('name', 'Admin package')->sole()), packagePayload(['name' => 'Admin package', 'price' => 8500]))->assertSessionHasNoErrors();
    $this->actingAs($admin)->post(route('admin.catalog.store'), ['name' => 'Uncategorised serum', 'price' => 500, 'cost' => 200, 'category' => ''])->assertSessionHasNoErrors();

    expect(Package::where('name', 'Admin package')->sole()->price)->toBe(8500.0)
        ->and(Product::where('name', 'Uncategorised serum')->exists())->toBeTrue();
});

it('books a package or a promotion online, at the time of its first service, at its own price', function () {
    $package = Package::where('slug', 'platinum-drip-5-plus-1')->sole();
    $branch = Branch::where('slug', 'cebu')->firstOrFail();

    $this->get(route('book'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('options', fn ($options) => collect($options)->contains(fn ($o) => $o['key'] === "package:{$package->id}" && (float) $o['price'] === 14000.0)
            && collect($options)->contains(fn ($o) => $o['kind'] === 'promotion')));

    $date = now()->addDays(2);
    while (! $branch->hoursOn(CarbonImmutable::parse($date->toDateString()))) {
        $date = $date->addDay();
    }
    $slots = $this->getJson(route('book.slots', ['package_id' => $package->id, 'branch_id' => $branch->id, 'date' => $date->toDateString()]))->assertOk()->json('slots');
    expect($slots)->not->toBeEmpty();

    $this->post(route('book.store'), [
        'package_id' => $package->id, 'branch_id' => $branch->id, 'date' => $date->toDateString(), 'time' => $slots[0],
        'first_name' => 'Lia', 'phone' => '0917 555 0303', 'privacy_consent' => true,
    ])->assertRedirect();

    $appointment = Appointment::sole();
    expect($appointment->package_id)->toBe($package->id)
        ->and($appointment->service_name)->toBe($package->name)
        ->and($appointment->treatment_id)->toBe($package->items->first()->treatment_id);
});

it('lists and books only live, published offers on the website', function () {
    $hiddenPackage = Package::where('slug', 'platinum-drip-5-plus-1')->sole();
    $hiddenPackage->update(['is_public' => false]);
    $offService = Treatment::where('slug', 'hydra-facial')->sole();
    $offService->update(['is_active' => false]);
    $ended = Promotion::where('slug', 'thermage-20-off')->sole();
    $ended->update(['ends_on' => now()->subDay()->toDateString()]);

    $this->get(route('book'))->assertOk()->assertInertia(fn ($page) => $page->where('options', fn ($options) => collect($options)
        ->pluck('key')->intersect(["package:{$hiddenPackage->id}", "service:{$offService->id}", "promotion:{$ended->id}"])->isEmpty()));

    $branch = Branch::where('slug', 'cebu')->firstOrFail();
    $this->post(route('book.store'), [
        'package_id' => $hiddenPackage->id, 'branch_id' => $branch->id, 'date' => now()->addDays(2)->toDateString(), 'time' => '11:00',
        'first_name' => 'Mia', 'phone' => '0917 555 0404', 'privacy_consent' => true,
    ])->assertSessionHasErrors('package_id');

    // The desk still sees the till-only package.
    $this->actingAs($this->owner)->get(route('admin.appointments.create'))->assertInertia(fn ($page) => $page
        ->where('options', fn ($options) => collect($options)->contains('key', "package:{$hiddenPackage->id}")));
});

it('creates a typed category on the spot for a service, a package and a promotion, and lists them under it on the site', function () {
    $this->actingAs($this->owner)->post(route('admin.catalog.services.store'), [
        'name' => 'Cool Sculpt Test', 'summary' => 'Test', 'description' => 'Test', 'duration_minutes' => 30, 'price' => 1000,
        'new_category' => 'Body Contouring',
    ])->assertSessionHasNoErrors();
    $category = TreatmentCategory::where('slug', 'body-contouring')->sole();
    expect(Treatment::where('name', 'Cool Sculpt Test')->sole()->treatment_category_id)->toBe($category->id);

    // The same name again reuses it rather than adding a twin.
    $this->actingAs($this->owner)->post(route('admin.offerings.packages.store'), packagePayload(['name' => 'Contour 3', 'new_category' => 'body contouring']))
        ->assertSessionHasNoErrors();
    expect(TreatmentCategory::where('slug', 'body-contouring')->count())->toBe(1)
        ->and(Package::where('name', 'Contour 3')->sole()->treatment_category_id)->toBe($category->id);

    $this->actingAs($this->owner)->post(route('admin.offerings.promotions.store'), [
        'title' => 'Contour week', 'summary' => 'Test', 'discount_type' => 'percent', 'discount_value' => 10,
        'is_active' => true, 'is_public' => true, 'payment_option' => 'none', 'items' => [], 'staff' => [],
        'new_category' => 'Body Contouring',
    ])->assertSessionHasNoErrors();
    expect(Promotion::where('title', 'Contour week')->sole()->treatment_category_id)->toBe($category->id);

    $this->get(route('packages.index'))->assertInertia(fn ($page) => $page->where('packages', fn ($p) => collect($p)->contains('group_slug', 'body-contouring')));
});

it('still needs a category for a service, typed or picked', function () {
    $this->actingAs($this->owner)->post(route('admin.catalog.services.store'), [
        'name' => 'No home', 'summary' => 'Test', 'description' => 'Test', 'duration_minutes' => 30, 'price' => 1000,
    ])->assertSessionHasErrors('treatment_category_id');
});
