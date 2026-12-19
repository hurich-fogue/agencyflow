<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends TenantModel
{
    protected $fillable = ['registration_number', 'make', 'model', 'seats', 'status'];

    public function trips(): HasMany
    {
        return $this->hasMany(Trip::class);
    }
}
