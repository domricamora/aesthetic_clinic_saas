<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\Page;
use Illuminate\Database\Seeder;

/**
 * The privacy policy, terms and data privacy notice. They are required content, not demo records, so every
 * install gets them, but only when missing: a page the owner has edited in Website pages is never overwritten.
 */
class LegalPagesSeeder extends Seeder
{
    public function run(): void
    {
        $organization = Organization::where('slug', config('clinic.organization'))->firstOrFail();

        foreach (MarketingContentSeeder::PAGES as $slug => [$title, $summary, , $sections]) {
            Page::withoutGlobalScopes()->firstOrCreate(
                ['organization_id' => $organization->id, 'slug' => $slug],
                ['title' => $title, 'summary' => $summary, 'sections' => $sections, 'reviewed_on' => now()],
            );
        }
    }
}
