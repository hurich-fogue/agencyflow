<?php

namespace App\Http\Controllers\Api;

use App\Models\Driver;
use App\Models\DriverAvailability;
use App\Models\Reservation;
use App\Models\Trip;
use App\Models\Vehicle;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TripController extends TenantCrudController
{
    protected function baseQuery(): Builder
    {
        $query = parent::baseQuery();

        if (request()->user()?->role?->slug === 'chauffeur') {
            $query->whereHas('driver', fn (Builder $drivers) => $drivers->where('user_id', request()->user()->id));
        }

        return $query;
    }

    protected function modelClass(): string
    {
        return Trip::class;
    }

    protected function relations(): array
    {
        return ['driver:id,name,phone', 'vehicle:id,registration_number,seats'];
    }

    protected function searchColumns(): array
    {
        return ['origin', 'destination', 'status'];
    }

    protected function rules(?int $id = null): array
    {
        $agencyId = app(TenantContext::class)->agencyId();

        return [
            'driver_id' => ['nullable', Rule::exists('drivers', 'id')->where('agency_id', $agencyId)],
            'vehicle_id' => ['nullable', Rule::exists('vehicles', 'id')->where('agency_id', $agencyId)],
            'origin' => ['required', 'string', 'max:120'],
            'destination' => ['required', 'string', 'max:120', 'different:origin'],
            'departure_at' => ['required', 'date'],
            'arrival_at' => ['required', 'date', 'after:departure_at'],
            'ticket_price_xaf' => ['required', 'integer', 'min:0'],
            'seats_total' => ['required', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', Rule::in(['scheduled', 'boarding', 'departed', 'completed', 'cancelled'])],
        ];
    }

    protected function beforePersist(array $data, ?int $id = null): array
    {
        $trip = $id === null ? null : Trip::query()->findOrFail($id);
        if ($trip === null) {
            $data['code'] = 'TRP-'.Str::upper((string) Str::ulid());
        }

        $vehicleId = $data['vehicle_id'] ?? $trip?->vehicle_id;
        $driverId = $data['driver_id'] ?? $trip?->driver_id;
        $seats = $data['seats_total'] ?? $trip?->seats_total;
        $status = $data['status'] ?? $trip?->status ?? 'scheduled';

        if ($vehicleId !== null) {
            $vehicle = Vehicle::query()->lockForUpdate()->findOrFail($vehicleId);

            $vehicleChanged = $trip === null || (isset($data['vehicle_id']) && (int) $data['vehicle_id'] !== (int) $trip->vehicle_id);

            if (! in_array($status, ['cancelled', 'completed'], true) && $vehicle->status !== 'active' && $vehicleChanged) {
                throw ValidationException::withMessages(['vehicle_id' => 'Seuls les véhicules actifs peuvent être affectés.']);
            }

            if ($seats > $vehicle->seats) {
                throw ValidationException::withMessages(['seats_total' => 'Le nombre de places dépasse la capacité du véhicule.']);
            }
        }

        if ($id !== null && isset($data['seats_total'])) {
            $bookedSeats = Reservation::query()
                ->where('trip_id', $trip->id)
                ->whereNotIn('status', ['cancelled'])
                ->sum('seat_count');

            if ($seats < $bookedSeats) {
                throw ValidationException::withMessages(['seats_total' => 'La capacité ne peut pas être inférieure aux places déjà réservées.']);
            }
        }

        if ($driverId !== null && ! in_array($status, ['cancelled', 'completed'], true)) {
            $driver = Driver::query()->lockForUpdate()->findOrFail($driverId);

            if ($driver->status !== 'active') {
                throw ValidationException::withMessages(['driver_id' => 'Seuls les chauffeurs actifs peuvent être affectés.']);
            }

            $unavailable = DriverAvailability::query()
                ->where('driver_id', $driverId)
                ->whereIn('status', ['unavailable', 'leave'])
                ->where('starts_at', '<', $data['arrival_at'] ?? $trip?->arrival_at)
                ->where('ends_at', '>', $data['departure_at'] ?? $trip?->departure_at)
                ->exists();

            if ($unavailable) {
                throw ValidationException::withMessages(['driver_id' => 'Le chauffeur est marqué indisponible sur cette période.']);
            }

            $overlap = Trip::query()
                ->where('driver_id', $driverId)
                ->whereNotIn('status', ['cancelled', 'completed'])
                ->where('departure_at', '<', $data['arrival_at'] ?? $trip?->arrival_at)
                ->where('arrival_at', '>', $data['departure_at'] ?? $trip?->departure_at)
                ->when($id !== null, fn ($query) => $query->where('id', '!=', $id))
                ->exists();

            if ($overlap) {
                throw ValidationException::withMessages(['driver_id' => 'Ce chauffeur est déjà affecté à un voyage sur cette période.']);
            }
        }

        if ($vehicleId !== null && ! in_array($status, ['cancelled', 'completed'], true)) {
            $overlap = Trip::query()
                ->where('vehicle_id', $vehicleId)
                ->whereNotIn('status', ['cancelled', 'completed'])
                ->where('departure_at', '<', $data['arrival_at'] ?? $trip?->arrival_at)
                ->where('arrival_at', '>', $data['departure_at'] ?? $trip?->departure_at)
                ->when($id !== null, fn ($query) => $query->where('id', '!=', $id))
                ->exists();

            if ($overlap) {
                throw ValidationException::withMessages(['vehicle_id' => 'Ce véhicule est déjà affecté à un voyage sur cette période.']);
            }
        }

        if ($trip !== null && isset($data['status']) && $data['status'] !== $trip->status) {
            $transitions = [
                'scheduled' => ['boarding', 'cancelled'],
                'boarding' => ['departed', 'cancelled'],
                'departed' => ['completed'],
                'completed' => [],
                'cancelled' => [],
            ];

            if (! in_array($data['status'], $transitions[$trip->status] ?? [], true)) {
                throw ValidationException::withMessages(['status' => 'Cette transition de statut n’est pas autorisée.']);
            }
        }

        if ($trip !== null && $status === 'cancelled'
            && Reservation::query()->where('trip_id', $trip->id)->where('status', '!=', 'cancelled')->exists()) {
            throw ValidationException::withMessages(['status' => 'Annulez d’abord les réservations de ce voyage.']);
        }

        return $data;
    }

    protected function canDelete(Model $model): bool
    {
        return ! Reservation::query()->where('trip_id', $model->getKey())->exists();
    }
}
