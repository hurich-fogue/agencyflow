<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Driver;
use App\Models\DriverAvailability;
use App\Models\Trip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DriverAvailabilityController extends Controller
{
    public function index(int $driverId): JsonResponse
    {
        $driver = Driver::query()->findOrFail($driverId);

        return response()->json($driver->availabilities()->orderBy('starts_at')->get());
    }

    public function store(Request $request, int $driverId): JsonResponse
    {
        $validated = $request->validate([
            'starts_at' => ['required', 'date', 'after:now'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'status' => ['sometimes', Rule::in(['available', 'unavailable', 'leave'])],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $availability = DB::transaction(function () use ($validated, $driverId): DriverAvailability {
            $driver = Driver::query()->lockForUpdate()->findOrFail($driverId);

            if (($validated['status'] ?? 'available') === 'available' && $driver->status !== 'active') {
                throw ValidationException::withMessages(['status' => 'Les disponibilités ne peuvent être ajoutées qu’à un chauffeur actif.']);
            }

            $overlappingTrip = Trip::query()
                ->where('driver_id', $driver->id)
                ->whereNotIn('status', ['cancelled', 'completed'])
                ->where('departure_at', '<', $validated['ends_at'])
                ->where('arrival_at', '>', $validated['starts_at'])
                ->exists();

            if ($overlappingTrip) {
                throw ValidationException::withMessages([
                    'starts_at' => 'Cette plage horaire chevauche un voyage déjà affecté au chauffeur.',
                ]);
            }

            $overlap = DriverAvailability::query()
                ->where('driver_id', $driver->id)
                ->where('starts_at', '<', $validated['ends_at'])
                ->where('ends_at', '>', $validated['starts_at'])
                ->lockForUpdate()
                ->exists();

            if ($overlap) {
                throw ValidationException::withMessages([
                    'starts_at' => 'Cette plage horaire chevauche une disponibilité existante.',
                ]);
            }

            return $driver->availabilities()->create($validated);
        });

        return response()->json($availability, 201);
    }

    public function destroy(int $driverId, int $id): JsonResponse
    {
        Driver::query()->findOrFail($driverId);
        $availability = DriverAvailability::query()
            ->where('driver_id', $driverId)
            ->findOrFail($id);
        $availability->delete();

        return response()->json(['message' => 'Disponibilité supprimée.']);
    }
}
