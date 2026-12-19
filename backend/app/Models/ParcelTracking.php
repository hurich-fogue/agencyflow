<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParcelTracking extends TenantModel
{
    protected $table = 'parcel_tracking';

    protected $fillable = ['parcel_id', 'created_by', 'status', 'location', 'note'];

    public function parcel(): BelongsTo
    {
        return $this->belongsTo(Parcel::class);
    }
}
