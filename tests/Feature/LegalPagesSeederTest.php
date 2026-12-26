<?php

use App\Models\Page;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\LegalPagesSeeder;
use Illuminate\Support\Facades\DB;

it('gives a production install the three legal pages and none of the demo content', function () {
    // A real clinic's install: production, with the demonstration content switched off.
    $this->app->detectEnvironment(fn (): string => 'production');
    config(['clinic.demo' => false]);

    $this->app->make(DatabaseSeeder::class)->run();

    expect(Page::withoutGlobalScopes()->orderBy('slug')->pluck('slug')->all())
        ->toBe(['data-privacy-notice', 'privacy-policy', 'terms'])
        ->and(DB::table('posts')->count())->toBe(0);
});

it('brings back a missing legal page and never overwrites one the owner edited', function () {
    $this->seed(DatabaseSeeder::class);
    Page::withoutGlobalScopes()->where('slug', 'terms')->update(['title' => 'Our terms, edited by the owner']);
    Page::withoutGlobalScopes()->where('slug', 'privacy-policy')->delete();

    $this->seed(LegalPagesSeeder::class);

    expect(Page::withoutGlobalScopes()->where('slug', 'terms')->value('title'))->toBe('Our terms, edited by the owner')
        ->and(Page::withoutGlobalScopes()->where('slug', 'privacy-policy')->exists())->toBeTrue();
});
