<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** @property int $id */
class Agency extends Model
{
    protected $fillable = ['name', 'slug', 'email', 'phone', 'city', 'country', 'status', 'dashboard_widgets'];

    protected function casts(): array
    {
        return ['dashboard_widgets' => 'array'];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}
