<?php

namespace App\Http\Controllers\Api;

use App\Models\Trip;
use App\Models\Vehicle;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rule;

class VehicleController extends TenantCrudController
{
    protected function modelClass(): string
    {
        return Vehicle::class;
    }

    protected function searchColumns(): array
    {
        return ['registration_number', 'make', 'model'];
    }

    protected function rules(?int $id = null): array
    {
        return [
            'registration_number' => ['required', 'string', 'max:32', Rule::unique('vehicles', 'registration_number')->where('agency_id', app(TenantContext::class)->agencyId())->ignore($id)],
            'make' => ['nullable', 'string', 'max:100'],
            'model' => ['nullable', 'string', 'max:100'],
            'seats' => ['required', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', Rule::in(['active', 'maintenance', 'inactive'])],
        ];
    }

    protected function canDelete(Model $model): bool
    {
        return ! Trip::query()->where('vehicle_id', $model->getKey())->exists();
    }
}
