<?php

namespace App\Http\Controllers\Api;

use App\Models\Driver;
use App\Models\Role;
use App\Models\Trip;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\Rule;

class DriverController extends TenantCrudController
{
    public function trips(int $id): JsonResponse
    {
        $driver = Driver::query()->with(['trips' => fn ($query) => $query
            ->with('vehicle:id,registration_number')
            ->latest('departure_at')])
            ->findOrFail($id);

        return response()->json(['driver' => $driver, 'trips' => $driver->trips]);
    }

    protected function modelClass(): string
    {
        return Driver::class;
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone', 'license_number'];
    }

    protected function relations(): array
    {
        return ['user:id,name,email'];
    }

    protected function rules(?int $id = null): array
    {
        $agencyId = app(TenantContext::class)->agencyId();
        $chauffeurRoleId = Role::query()->where('slug', 'chauffeur')->value('id');

        return [
            'user_id' => [
                'nullable',
                Rule::exists('users', 'id')
                    ->where('agency_id', $agencyId)
                    ->where('role_id', $chauffeurRoleId)
                    ->where('is_active', true),
                Rule::unique('drivers', 'user_id')->where('agency_id', $agencyId)->ignore($id),
            ],
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32'],
            'license_number' => ['nullable', 'string', 'max:64', Rule::unique('drivers', 'license_number')->where('agency_id', app(TenantContext::class)->agencyId())->ignore($id)],
            'license_expires_at' => ['nullable', 'date'],
            'status' => ['sometimes', Rule::in(['active', 'inactive', 'on_leave'])],
        ];
    }

    protected function canDelete(Model $model): bool
    {
        return ! Trip::query()->where('driver_id', $model->getKey())->exists();
    }
}
