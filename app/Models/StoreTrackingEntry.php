<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreTrackingEntry extends Model
{
    use HasFactory;

    protected $fillable = [
        'store_id',
        'created_by_user_id',
        'data',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'data' => 'array',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
