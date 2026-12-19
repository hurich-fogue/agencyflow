<?php

namespace App\Http\Controllers\Api;

use App\Models\Customer;
use App\Models\Reservation;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CustomerController extends TenantCrudController
{
    public function index(Request $request): JsonResponse
    {
        $query = Customer::query()
            ->withCount('reservations')
            ->withSum('reservations', 'total_amount_xaf');
        $search = trim((string) $request->query('search', ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder->where('name', 'like', '%'.$search.'%')
                    ->orWhere('phone', 'like', '%'.$search.'%')
                    ->orWhere('email', 'like', '%'.$search.'%')
                    ->orWhere('identity_number', 'like', '%'.$search.'%');
            });
        }

        return response()->json($query->latest()->paginate(
            min(max($request->integer('per_page', 15), 1), 100)
        ));
    }

    public function history(int $id): JsonResponse
    {
        $customer = Customer::query()->with(['reservations' => fn ($query) => $query
            ->with(['trip', 'parcel', 'tickets', 'payments'])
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
