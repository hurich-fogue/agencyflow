<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends TenantModel
{
    protected $fillable = ['name', 'phone', 'email', 'identity_number'];

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }
}
