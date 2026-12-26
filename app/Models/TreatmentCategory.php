<?php

namespace App\Models;

use App\Casts\AssetUrl;
use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class TreatmentCategory extends Model
{
    use BelongsToOrganization;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['image' => AssetUrl::class];
    }

    /** The id for a category the office typed in: the existing one of that name, or a new one at the end of the list. */
    public static function named(string $name): int
    {
        $name = trim($name);
        $slug = Str::slug($name) ?: 'category';

        return (int) static::firstOrCreate(['slug' => $slug], ['name' => $name, 'sort' => (int) static::max('sort') + 1])->id;
    }

    /** @return HasMany<Treatment, $this> */
    public function treatments(): HasMany
    {
        return $this->hasMany(Treatment::class)->where('is_active', true)->orderBy('sort');
    }
}
