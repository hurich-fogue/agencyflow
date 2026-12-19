<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Parcel extends TenantModel
{
    protected $fillable = [
        'tracking_number', 'sender_name', 'sender_phone', 'receiver_name', 'receiver_phone',
        'origin', 'destination', 'description', 'weight_kg', 'price_xaf', 'status',
        'received_at', 'delivered_at',
    ];

    protected function casts(): array
    {
        return ['weight_kg' => 'decimal:2', 'received_at' => 'datetime', 'delivered_at' => 'datetime'];
    }

    public function tracking(): HasMany
    {
        return $this->hasMany(ParcelTracking::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
