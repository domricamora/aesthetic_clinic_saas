<?php

use App\Models\Branch;
use App\Models\Product;
use App\Models\Treatment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

// Seeded people and items several test files share. Here, not in one test
// file, so a parallel worker that never loads that file still has them.

function boss(): User
{
    return User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
}

function till(): User
{
    return User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
}

/** Refunds and big discounts are the owner's to give (see ApprovalsTest for the staff side). */
function counterOwner(): User
{
    return User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
}

function facial(): Treatment
{
    return Treatment::where('slug', 'hydra-facial')->firstOrFail();
}

function balm(): Product
{
    return Product::where('slug', 'cleansing-balm-100ml')->firstOrFail();
}

/** A treatment on promotion sells at the promo price, not the list price. */
function facialPrice(): float
{
    $treatment = facial();

    return (float) ($treatment->promo_price ?: $treatment->price);
}

/** The branch that holds the opening stock (the first one seeded). */
function shop(): Branch
{
    return Branch::where('slug', 'cebu')->firstOrFail();
}

/** The front-desk login that rings up sales. */
function desk(): User
{
    return User::where('email', 'reception@aestheticclinic.test')->firstOrFail();
}
