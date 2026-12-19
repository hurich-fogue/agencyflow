<?php

namespace App\Http\Controllers\Api;

use App\Models\Customer;
use App\Models\Reservation;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\Rule;

class CustomerController extends TenantCrudController
{
    public function history(int $id): JsonResponse
    {
        $customer = Customer::query()->with(['reservations' => fn ($query) => $query
            ->with(['trip', 'tickets', 'payments'])
            ->latest()])
            ->findOrFail($id);

        return response()->json(['customer' => $customer, 'reservations' => $customer->reservations]);
    }

    protected function modelClass(): string
    {
        return Customer::class;
    }

    protected function searchColumns(): array
    {
        return ['name', 'phone', 'email'];
    }

    protected function rules(?int $id = null): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32', Rule::unique('customers', 'phone')->where('agency_id', app(TenantContext::class)->agencyId())->ignore($id)],
            'email' => ['nullable', 'email', 'max:255'],
            'identity_number' => ['nullable', 'string', 'max:64'],
        ];
    }

    protected function canDelete(Model $model): bool
    {
        return ! Reservation::query()->where('customer_id', $model->getKey())->exists();
    }
}
