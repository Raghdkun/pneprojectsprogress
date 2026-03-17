<?php

namespace Tests\Feature\Store;

use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoreApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_create_store(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson(route('stores.store'), [
            'store_number' => '03795-00001',
            'name' => 'Riyadh Center',
            'latitude' => 24.7136,
            'longitude' => 46.6753,
            'address' => 'Riyadh',
        ]);

        $response->assertCreated();
        $this->assertDatabaseHas('stores', [
            'store_number' => '03795-00001',
            'name' => 'Riyadh Center',
        ]);
    }

    public function test_store_number_must_match_expected_format(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson(route('stores.store'), [
            'store_number' => '3795-1',
            'name' => 'Invalid Format',
            'latitude' => 24.7136,
            'longitude' => 46.6753,
        ]);

        $response->assertUnprocessable();
        $response->assertJsonValidationErrors(['store_number']);
    }

    public function test_schema_field_can_be_created_for_store(): void
    {
        $user = User::factory()->create();
        $store = Store::query()->create([
            'store_number' => '03795-00002',
            'name' => 'Store B',
            'latitude' => 24.7,
            'longitude' => 46.6,
        ]);

        $response = $this->actingAs($user)->postJson(route('stores.schema-fields.store', $store), [
            'key' => 'progress_status',
            'label' => 'Progress Status',
            'type' => 'status',
            'required' => true,
            'options' => ['Open', 'In Progress', 'Done'],
        ]);

        $response->assertCreated();
        $this->assertDatabaseHas('store_schema_fields', [
            'store_id' => $store->id,
            'key' => 'progress_status',
        ]);
    }

    public function test_tracking_entry_must_follow_store_schema(): void
    {
        $user = User::factory()->create();
        $store = Store::query()->create([
            'store_number' => '03795-00003',
            'name' => 'Store C',
            'latitude' => 24.8,
            'longitude' => 46.7,
        ]);

        $store->schemaFields()->create([
            'key' => 'checklist_count',
            'label' => 'Checklist Count',
            'type' => 'number',
            'required' => true,
        ]);

        $response = $this->actingAs($user)->postJson(route('stores.tracking-entries.store', $store), [
            'data' => [
                'checklist_count' => 'not-a-number',
            ],
        ]);

        $response->assertUnprocessable();
        $response->assertJsonValidationErrors(['data.checklist_count']);
    }
}
