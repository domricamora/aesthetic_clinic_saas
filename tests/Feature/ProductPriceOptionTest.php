<?php

use App\Actions\Pos\RingUpSale;
use App\Models\Product;
use App\Models\ProductStock;
use Database\Seeders\DatabaseSeeder;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

it('defaults a new product to fixed pricing', function () {
    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Cleansing Balm 100ml',
        'sku' => 'PRICE-001',
        'category' => 'Skincare',
        'price' => 850,
        'cost' => 400,
    ])->assertRedirect();

    expect(Product::where('sku', 'PRICE-001')->value('price_option'))
        ->toBe('fixed');
});

it('stores and returns range pricing', function () {
    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Serum Range',
        'sku' => 'PRICE-002',
        'category' => 'Skincare',
        'price' => 1200,
        'cost' => 600,
        'price_option' => 'range',
        'price_from' => 950,
        'price_to' => 1450,
    ])->assertRedirect();

    $product = Product::where('sku', 'PRICE-002')->firstOrFail();

    expect($product->price_option)->toBe('range')
        ->and($product->price_from)->toBe(950.0)
        ->and($product->price_to)->toBe(1450.0)
        // The register charges the anchor price; from/to are the band.
        ->and($product->resolvePrice())->toBe(1200.0);
});

it('stores and returns scheduled pricing', function () {
    $today = now()->toDateString();
    $tomorrow = now()->addDay()->toDateString();

    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Dated Cream',
        'sku' => 'PRICE-003',
        'category' => 'Skincare',
        'price' => 700,
        'cost' => 350,
        'price_option' => 'scheduled',
        'price_schedule' => [
            ['from' => $today, 'to' => $tomorrow, 'price' => 550],
        ],
    ])->assertRedirect();

    $product = Product::where('sku', 'PRICE-003')->firstOrFail();

    expect($product->price_option)->toBe('scheduled')
        ->and($product->price_schedule[0]['from'])->toBe($today)
        ->and($product->price_schedule[0]['to'])->toBe($tomorrow)
        ->and($product->price_schedule[0]['price'])->toBe(550)
        // Inside the window the dated price wins.
        ->and($product->resolvePrice($today))->toBe(550.0)
        ->and($product->resolvePrice($tomorrow))->toBe(550.0)
        // Outside the window the base price applies.
        ->and($product->resolvePrice(now()->addWeek()->toDateString()))->toBe(700.0);
});

it('lets a fixed price win over a schedule for the same day', function () {
    $today = now()->toDateString();

    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Fixed Balm',
        'sku' => 'PRICE-004',
        'category' => 'Skincare',
        'price' => 900,
        'cost' => 450,
    ])->assertRedirect();

    $product = Product::where('sku', 'PRICE-004')->firstOrFail();
    $product->update([
        'price_option' => 'fixed',
        'price_schedule' => [
            ['from' => $today, 'to' => now()->addMonth()->toDateString(), 'price' => 150],
        ],
    ]);

    // A schedule exists for today, but fixed pricing always wins.
    expect($product->resolvePrice($today))->toBe(900.0);
});

it('rings up a product at its scheduled price on the register', function () {
    $today = now()->toDateString();

    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Scheduled Serum',
        'sku' => 'PRICE-005',
        'category' => 'Skincare',
        'price' => 1000,
        'cost' => 500,
        'price_option' => 'scheduled',
        'price_schedule' => [
            ['from' => $today, 'to' => now()->addDay()->toDateString(), 'price' => 800],
        ],
    ])->assertRedirect();

    $product = Product::where('sku', 'PRICE-005')->firstOrFail();

    ProductStock::create([
        'organization_id' => boss()->organization_id,
        'product_id' => $product->id,
        'branch_id' => shop()->id,
        'on_hand' => 10,
        'reorder_level' => 0,
    ]);

    $completed = app(RingUpSale::class)([
        'branch_id' => shop()->id,
        'items' => [['kind' => 'product', 'id' => $product->id, 'quantity' => 2]],
        'method' => 'cash',
        'amount' => 1600,
    ], desk());

    expect($completed->sale->total)->toBe(1600.0)
        ->and($completed->sale->items()->sole()->unit_price)->toBe(800.0);
});

it('refuses a product price option that is not one of the three', function () {
    $this->actingAs(boss())->post('/admin/catalog', [
        'name' => 'Bad Price',
        'sku' => 'PRICE-006',
        'category' => 'Skincare',
        'price' => 100,
        'cost' => 50,
        'price_option' => 'auction',
    ])->assertSessionHasErrors('price_option');
});
