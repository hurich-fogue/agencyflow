<?php

namespace App\Http\Controllers\Api;

use App\Models\Parcel;
use App\Models\ParcelTracking;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ParcelController extends TenantCrudController
{
    protected function modelClass(): string
    {
        return Parcel::class;
    }

    protected function searchColumns(): array
    {
        return ['tracking_number', 'sender_name', 'receiver_name', 'destination'];
    }

    protected function rules(?int $id = null): array
    {
        return [
            'sender_name' => ['required', 'string', 'max:255'],
            'sender_phone' => ['required', 'string', 'max:32'],
            'receiver_name' => ['required', 'string', 'max:255'],
            'receiver_phone' => ['required', 'string', 'max:32'],
            'origin' => ['required', 'string', 'max:120'],
            'destination' => ['required', 'string', 'max:120', 'different:origin'],
            'description' => ['nullable', 'string', 'max:255'],
            'weight_kg' => ['nullable', 'numeric', 'gt:0', 'max:5000'],
            'price_xaf' => ['required', 'integer', 'min:0'],
        ];
    }

    public function store(Request $request): JsonResponse
    {
        $parcel = Parcel::query()->create([
            ...$request->validate($this->rules()),
            'tracking_number' => 'AF-'.Str::upper((string) Str::ulid()),
            'status' => 'registered',
        ]);
        $this->recordTracking($parcel, 'registered', $request);

        return response()->json($parcel->load('tracking'), 201);
    }

    public function tracking(int $id): JsonResponse
    {
        $parcel = Parcel::query()->with('tracking')->findOrFail($id);

        return response()->json([
            'tracking_number' => $parcel->tracking_number,
            'status' => $parcel->status,
            'origin' => $parcel->origin,
            'destination' => $parcel->destination,
            'received_at' => $parcel->received_at,
            'delivered_at' => $parcel->delivered_at,
            'events' => $parcel->tracking,
        ]);
    }

    public function changeStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['in_transit', 'arrived', 'delivered', 'cancelled'])],
            'location' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $parcel = DB::transaction(function () use ($validated, $id, $request): Parcel {
            $parcel = Parcel::query()->lockForUpdate()->findOrFail($id);
            $allowedNext = [
                'registered' => ['in_transit', 'cancelled'],
                'in_transit' => ['arrived', 'cancelled'],
                'arrived' => ['delivered', 'cancelled'],
                'delivered' => [],
                'cancelled' => [],
            ];

            if (! in_array($validated['status'], $allowedNext[$parcel->status] ?? [], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Cette transition de statut n’est pas autorisée.',
                ]);
            }

            $timestamps = match ($validated['status']) {
                'arrived' => ['received_at' => now()],
                'delivered' => ['delivered_at' => now()],
                default => [],
            };
            $parcel->update(['status' => $validated['status'], ...$timestamps]);
            $this->recordTracking($parcel, $validated['status'], $request, $validated['location'] ?? null, $validated['note'] ?? null);

            return $parcel;
        });

        return response()->json($parcel->load('tracking'));
    }

    protected function afterCreate(Model $model): void
    {
        $this->recordTracking($model, 'registered', request());
    }

    protected function canDelete(Model $model): bool
    {
        return ! Payment::query()->where('parcel_id', $model->getKey())->exists();
    }

    private function recordTracking(Parcel $parcel, string $status, Request $request, ?string $location = null, ?string $note = null): void
    {
        ParcelTracking::query()->create([
            'parcel_id' => $parcel->id,
            'created_by' => $request->user()->id,
            'status' => $status,
            'location' => $location,
            'note' => $note,
        ]);
    }
}
