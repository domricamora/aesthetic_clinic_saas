<?php

use App\Models\Attendance;
use App\Models\Employee;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    Storage::fake('local');
    $this->prunePublicPath = storage_path('framework/testing/public-photos-'.Str::uuid());
    $this->app->usePublicPath($this->prunePublicPath);
    File::ensureDirectoryExists($this->prunePublicPath);
});

afterEach(function () {
    $this->app->usePublicPath(base_path('public'));
    File::deleteDirectory($this->prunePublicPath);
});

it('prunes only old unreferenced generated public and kiosk photos', function () {
    $suffix = Str::lower(Str::random(6));
    $referencedProduct = "products/keep-{$suffix}.webp";
    $referencedBodyImage = "journal/body-{$suffix}.webp";
    $orphan = "promotions/orphan-{$suffix}.webp";
    $recent = "packages/recent-{$suffix}.webp";

    DB::table('products')->where('id', Product::value('id'))
        ->update(['image' => "/media/photos/{$referencedProduct}"]);
    DB::table('posts')->insert([
        'organization_id' => User::where('email', 'owner@aestheticclinic.test')->value('organization_id'),
        'title' => 'Photo pruning test',
        'slug' => 'photo-pruning-'.$suffix,
        'category' => 'Test',
        'excerpt' => 'Photo pruning',
        'body' => "![](https://example.com/media/photos/{$referencedBodyImage})",
        'author_name' => 'Test',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $publicFiles = [
        $referencedProduct,
        $referencedBodyImage,
        $orphan,
        $recent,
    ];
    foreach ($publicFiles as $path) {
        $fullPath = public_path('media/photos/'.$path);
        File::ensureDirectoryExists(dirname($fullPath));
        File::put($fullPath, 'test image');
    }

    $old = now()->subDays(2)->getTimestamp();
    touch(public_path("media/photos/{$orphan}"), $old);
    touch(public_path("media/photos/{$referencedProduct}"), $old);
    touch(public_path("media/photos/{$referencedBodyImage}"), $old);

    $employee = Employee::active()->firstOrFail();
    $privateReference = "kiosk/2026-01/keep-{$suffix}.jpg";
    $privateOrphan = "kiosk/2026-01/orphan-{$suffix}.webp";
    Storage::disk('local')->put($privateReference, 'referenced photo');
    Storage::disk('local')->put($privateOrphan, 'orphan photo');
    touch(Storage::disk('local')->path($privateReference), $old);
    touch(Storage::disk('local')->path($privateOrphan), $old);
    Attendance::create([
        'organization_id' => $employee->organization_id,
        'employee_id' => $employee->id,
        'work_date' => '2099-01-15',
        'source' => 'kiosk',
        'photo_in' => $privateReference,
    ]);

    $this->artisan('clinic:photos-prune', ['--dry-run' => true])
        ->expectsOutputToContain('Would remove 2 unreferenced photo(s)')
        ->assertSuccessful();

    expect(File::exists(public_path("media/photos/{$orphan}")))->toBeTrue()
        ->and(Storage::disk('local')->exists($privateOrphan))->toBeTrue();

    $this->artisan('clinic:photos-prune')
        ->expectsOutputToContain('Removed 2 unreferenced photo(s)')
        ->assertSuccessful();

    expect(File::exists(public_path("media/photos/{$referencedProduct}")))->toBeTrue()
        ->and(File::exists(public_path("media/photos/{$referencedBodyImage}")))->toBeTrue()
        ->and(File::exists(public_path("media/photos/{$orphan}")))->toBeFalse()
        ->and(File::exists(public_path("media/photos/{$recent}")))->toBeTrue()
        ->and(Storage::disk('local')->exists($privateReference))->toBeTrue()
        ->and(Storage::disk('local')->exists($privateOrphan))->toBeFalse();
});
