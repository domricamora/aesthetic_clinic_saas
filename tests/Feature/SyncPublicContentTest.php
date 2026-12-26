<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SyncPublicContentTest extends TestCase
{
    use RefreshDatabase;

    public function test_content_sync_excludes_operational_data_and_preserves_product_stock(): void
    {
        $now = now();
        $organizationId = DB::table('organizations')->insertGetId([
            'name' => 'Aesthetic Clinic',
            'slug' => 'aesthetic-clinic',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $userId = DB::table('users')->insertGetId([
            'name' => 'Existing Staff',
            'email' => 'existing-staff@example.test',
            'password' => bcrypt('password'),
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $leadId = DB::table('leads')->insertGetId([
            'organization_id' => $organizationId,
            'first_name' => 'Existing',
            'source' => 'website',
            'stage' => 'new',
            'form' => 'contact',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $branchId = DB::table('branches')->insertGetId([
            'organization_id' => $organizationId,
            'name' => 'Main Branch',
            'slug' => 'main',
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $productId = DB::table('products')->insertGetId([
            'organization_id' => $organizationId,
            'name' => 'Local Product',
            'slug' => 'local-product',
            'sku' => 'LIVE-SKU',
            'category' => 'Skincare',
            'price' => 100,
            'cost' => 40,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        DB::table('product_stocks')->insert([
            'organization_id' => $organizationId,
            'product_id' => $productId,
            'branch_id' => $branchId,
            'on_hand' => 12,
            'reorder_level' => 3,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        $path = tempnam(sys_get_temp_dir(), 'clinic-content-');
        $this->assertNotFalse($path);

        try {
            $this->artisan('clinic:content', ['action' => 'export', 'file' => $path])
                ->assertSuccessful();

            $snapshot = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
            $this->assertArrayNotHasKey('users', $snapshot);
            $this->assertArrayNotHasKey('leads', $snapshot);
            $this->assertArrayNotHasKey('clients', $snapshot);
            $this->assertArrayNotHasKey('sales', $snapshot);

            $snapshot['products'][0]['name'] = 'Updated Public Name';
            $snapshot['products'][0]['price'] = 125;
            file_put_contents($path, json_encode($snapshot, JSON_THROW_ON_ERROR));

            $this->artisan('clinic:content', ['action' => 'import', 'file' => $path, '--force' => true])
                ->assertSuccessful();

            $this->assertDatabaseHas('products', [
                'id' => $productId,
                'name' => 'Updated Public Name',
                'price' => 125,
                'sku' => 'LIVE-SKU',
                'cost' => 40,
            ]);
            $this->assertDatabaseHas('product_stocks', [
                'product_id' => $productId,
                'branch_id' => $branchId,
                'on_hand' => 12,
                'reorder_level' => 3,
            ]);
            $this->assertDatabaseHas('users', ['id' => $userId, 'email' => 'existing-staff@example.test']);
            $this->assertDatabaseHas('leads', ['id' => $leadId, 'first_name' => 'Existing']);
        } finally {
            @unlink($path);
        }
    }
}
