<?php

namespace Database\Seeders;

use App\Models\Store;
use App\Models\StoreSchemaField;
use App\Models\StoreTrackingEntry;
use App\Models\User;
use Illuminate\Database\Seeder;

class StoreSeeder extends Seeder
{
    public function run(): void
    {
        $userId = User::query()->value('id');

        $stores = [
            [
                'store_number' => '03795-00001',
                'name' => 'North Riyadh Branch',
                'latitude' => 24.774265,
                'longitude' => 46.738586,
                'address' => 'Riyadh, Al Yasmin',
            ],
            [
                'store_number' => '03795-00002',
                'name' => 'Olaya Central Branch',
                'latitude' => 24.711053,
                'longitude' => 46.674878,
                'address' => 'Riyadh, Olaya',
            ],
            [
                'store_number' => '03795-00003',
                'name' => 'Diriyah Outlet',
                'latitude' => 24.742336,
                'longitude' => 46.576668,
                'address' => 'Diriyah, Historic Zone',
            ],
        ];

        foreach ($stores as $storeData) {
            $store = Store::query()->updateOrCreate(
                ['store_number' => $storeData['store_number']],
                $storeData,
            );

            $schema = [
                [
                    'key' => 'daily_sales',
                    'label' => 'Daily Sales',
                    'type' => 'number',
                    'required' => true,
                    'options' => null,
                    'sort_order' => 1,
                ],
                [
                    'key' => 'staff_on_shift',
                    'label' => 'Staff On Shift',
                    'type' => 'number',
                    'required' => true,
                    'options' => null,
                    'sort_order' => 2,
                ],
                [
                    'key' => 'health_status',
                    'label' => 'Health Status',
                    'type' => 'status',
                    'required' => true,
                    'options' => ['good', 'warning', 'critical'],
                    'sort_order' => 3,
                ],
                [
                    'key' => 'promotion_active',
                    'label' => 'Promotion Active',
                    'type' => 'boolean',
                    'required' => false,
                    'options' => null,
                    'sort_order' => 4,
                ],
            ];

            foreach ($schema as $field) {
                StoreSchemaField::query()->updateOrCreate(
                    [
                        'store_id' => $store->id,
                        'key' => $field['key'],
                    ],
                    $field + ['store_id' => $store->id],
                );
            }

            $entries = [
                [
                    'daily_sales' => 12450,
                    'staff_on_shift' => 8,
                    'health_status' => 'good',
                    'promotion_active' => true,
                ],
                [
                    'daily_sales' => 10990,
                    'staff_on_shift' => 7,
                    'health_status' => 'warning',
                    'promotion_active' => false,
                ],
                [
                    'daily_sales' => 13210,
                    'staff_on_shift' => 9,
                    'health_status' => 'good',
                    'promotion_active' => true,
                ],
            ];

            foreach ($entries as $index => $data) {
                StoreTrackingEntry::query()->updateOrCreate(
                    [
                        'store_id' => $store->id,
                        'notes' => 'Auto-seeded sample entry '.($index + 1),
                    ],
                    [
                        'store_id' => $store->id,
                        'created_by_user_id' => $userId,
                        'data' => $data,
                        'notes' => 'Auto-seeded sample entry '.($index + 1),
                    ],
                );
            }
        }
    }
}
