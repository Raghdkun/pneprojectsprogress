<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Model;

class Store extends Model
{
    use HasFactory;

    protected $fillable = [
        'store_number',
        'name',
        'latitude',
        'longitude',
        'address',
        'polygon_geojson',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'polygon_geojson' => 'array',
        ];
    }

    public function schemaFields(): HasMany
    {
        return $this->hasMany(StoreSchemaField::class)->orderBy('sort_order');
    }

    public function trackingEntries(): HasMany
    {
        return $this->hasMany(StoreTrackingEntry::class)->latest();
    }
}
