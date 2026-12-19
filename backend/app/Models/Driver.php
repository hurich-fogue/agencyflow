<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Driver extends TenantModel
{
    protected $fillable = ['user_id', 'name', 'phone', 'license_number', 'license_expires_at', 'status'];

    protected function casts(): array
    {
        return ['license_expires_at' => 'date'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function trips(): HasMany
    {
        return $this->hasMany(Trip::class);
    }

    public function availabilities(): HasMany
    {
        return $this->hasMany(DriverAvailability::class);
    }
}
