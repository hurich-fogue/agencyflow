<?php

namespace App\Models;

use App\Models\Scopes\TenantScope;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[ScopedBy([TenantScope::class])]
abstract class TenantModel extends Model
{
    protected $guarded = ['id', 'agency_id'];

    protected static function booted(): void
    {
        static::creating(function (TenantModel $model): void {
            $agencyId = app(TenantContext::class)->agencyId();

            if ($agencyId === null) {
                throw new \LogicException('A tenant context is required to create agency data.');
            }

            $model->agency_id = $agencyId;
        });
    }

    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class);
    }
}
