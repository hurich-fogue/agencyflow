<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AgencyNotification extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $table = 'notifications';

    protected $keyType = 'string';

    protected $fillable = ['id', 'agency_id', 'user_id', 'title', 'body', 'data', 'read_at'];

    protected function casts(): array
    {
        return ['data' => 'array', 'read_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
