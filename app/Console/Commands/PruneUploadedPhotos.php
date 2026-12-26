<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class PruneUploadedPhotos extends Command
{
    protected $signature = 'clinic:photos-prune {--dry-run : Report orphaned uploads without deleting them}';

    protected $description = 'Remove old uploaded photos that are no longer referenced by clinic records';

    private const PUBLIC_UPLOAD_FOLDERS = [
        'clients',
        'journal',
        'packages',
        'products',
        'promotions',
        'staff',
        'treatments',
    ];

    /** @var array<string, list<string>> */
    private const PHOTO_COLUMNS = [
        'branches' => ['image'],
        'clients' => ['photo'],
        'employees' => ['photo'],
        'packages' => ['image'],
        'posts' => ['image'],
        'products' => ['image'],
        'promotions' => ['image'],
        'specialists' => ['photo'],
        'treatments' => ['image'],
    ];

    public function handle(): int
    {
        $cutoff = now()->subDay()->getTimestamp();
        $references = $this->publicPhotoReferences();
        $disk = Storage::disk('local');
        $privateReferences = $this->privatePhotoReferences();
        $dryRun = (bool) $this->option('dry-run');
        $removed = 0;
        $failures = 0;

        foreach (self::PUBLIC_UPLOAD_FOLDERS as $folder) {
            $directory = public_path("media/photos/{$folder}");
            if (! File::isDirectory($directory)) {
                continue;
            }

            foreach (File::allFiles($directory) as $file) {
                $relative = str_replace(
                    '\\',
                    '/',
                    ltrim(substr($file->getPathname(), strlen(public_path())), '\\/'),
                );
                if (! $this->isGeneratedPhoto($file->getFilename())
                    || isset($references[$relative])
                    || $file->getMTime() >= $cutoff) {
                    continue;
                }

                if (! $dryRun && ! File::delete($file->getPathname())) {
                    $this->error("Could not remove {$relative}.");
                    $failures++;

                    continue;
                }
                $removed++;
            }
        }

        foreach ($disk->allFiles('kiosk') as $path) {
            if (! in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png', 'webp'], true)
                || isset($privateReferences[$path])
                || $disk->lastModified($path) >= $cutoff) {
                continue;
            }

            if (! $dryRun && ! $disk->delete($path)) {
                $this->error("Could not remove private kiosk photo {$path}.");
                $failures++;

                continue;
            }
            $removed++;
        }

        $this->info(($dryRun ? 'Would remove ' : 'Removed ').$removed.' unreferenced photo(s) older than 24 hours.');

        return $failures === 0 ? self::SUCCESS : self::FAILURE;
    }

    /** @return array<string, true> */
    private function publicPhotoReferences(): array
    {
        $references = [];
        foreach (self::PHOTO_COLUMNS as $table => $columns) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            foreach ($columns as $column) {
                if (! Schema::hasColumn($table, $column)) {
                    continue;
                }

                foreach (DB::table($table)->whereNotNull($column)->pluck($column) as $value) {
                    $path = $this->publicPath($value);
                    if ($path !== null) {
                        $references[$path] = true;
                    }
                }
            }
        }

        if (Schema::hasTable('posts') && Schema::hasColumn('posts', 'body')) {
            foreach (DB::table('posts')->whereNotNull('body')->pluck('body') as $body) {
                preg_match_all('~/media/photos/journal/[^)\\s"<>]+~', (string) $body, $matches);
                foreach ($matches[0] as $value) {
                    $path = $this->publicPath($value);
                    if ($path !== null) {
                        $references[$path] = true;
                    }
                }
            }
        }

        return $references;
    }

    private function publicPath(mixed $value): ?string
    {
        if (! is_string($value) || $value === '') {
            return null;
        }

        $path = ltrim((string) (parse_url($value, PHP_URL_PATH) ?: $value), '/');

        return str_starts_with($path, 'media/photos/') ? $path : null;
    }

    private function isGeneratedPhoto(string $filename): bool
    {
        return preg_match('/-[a-z0-9]{6}\\.webp$/i', $filename) === 1;
    }

    /** @return array<string, true> */
    private function privatePhotoReferences(): array
    {
        if (! Schema::hasTable('attendances') || ! Schema::hasColumn('attendances', 'photo_in')) {
            return [];
        }

        return DB::table('attendances')
            ->whereNotNull('photo_in')
            ->pluck('photo_in')
            ->filter(fn (mixed $path): bool => is_string($path) && str_starts_with($path, 'kiosk/'))
            ->mapWithKeys(fn (string $path): array => [$path => true])
            ->all();
    }
}
