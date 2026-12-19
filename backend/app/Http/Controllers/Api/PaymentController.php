<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Parcel;
use App\Models\Payment;
use App\Models\Reservation;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'status' => ['nullable', Rule::in(['pending', 'completed', 'failed', 'refunded', 'cancelled'])],
        ]);
        $query = Payment::query()->with(['reservation.customer', 'parcel']);

        if (! empty($validated['from'])) {
            $query->whereDate('paid_at', '>=', $validated['from']);
        }

        if (! empty($validated['to'])) {
            $query->whereDate('paid_at', '<=', $validated['to']);
        }

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        return response()->json($query->latest()->paginate(min(max($request->integer('per_page', 15), 1), 100)));
    }

    public function store(Request $request): JsonResponse
    {
        $agencyId = app(TenantContext::class)->agencyId();
        $validated = $request->validate([
            'reservation_id' => ['nullable', Rule::exists('reservations', 'id')->where('agency_id', $agencyId)],
            'parcel_id' => ['nullable', Rule::exists('parcels', 'id')->where('agency_id', $agencyId)],
            'amount_xaf' => ['required', 'integer', 'min:1'],
            'method' => ['required', Rule::in(['cash', 'mobile_money', 'bank_transfer', 'card'])],
            'status' => ['sometimes', Rule::in(['pending', 'completed', 'failed'])],
        ]);

        if ((isset($validated['reservation_id']) ? 1 : 0) + (isset($validated['parcel_id']) ? 1 : 0) !== 1) {
            throw ValidationException::withMessages([
                'reservation_id' => 'Un paiement doit être associé à une réservation ou à un colis, mais pas aux deux.',
            ]);
        }

        $payment = DB::transaction(function () use ($validated, $request): Payment {
            if (isset($validated['reservation_id'])) {
                $reservation = Reservation::query()->lockForUpdate()->findOrFail($validated['reservation_id']);

                if ($reservation->status === 'cancelled') {
                    throw ValidationException::withMessages(['reservation_id' => 'Une réservation annulée ne peut pas recevoir de paiement.']);
                }

                $reservedAmount = Payment::query()
                    ->where('reservation_id', $reservation->id)
                    ->whereIn('status', ['pending', 'completed'])
                    ->sum('amount_xaf');

                if ($reservedAmount + $validated['amount_xaf'] > $reservation->total_amount_xaf) {
                    throw ValidationException::withMessages(['amount_xaf' => 'Le montant dépasse le solde de la réservation.']);
                }
            }

            if (isset($validated['parcel_id'])) {
                $parcel = Parcel::query()->lockForUpdate()->findOrFail($validated['parcel_id']);

                if ($parcel->status === 'cancelled') {
                    throw ValidationException::withMessages(['parcel_id' => 'Un colis annulé ne peut pas recevoir de paiement.']);
                }

                $reservedAmount = Payment::query()
                    ->where('parcel_id', $parcel->id)
                    ->whereIn('status', ['pending', 'completed'])
                    ->sum('amount_xaf');

                if ($reservedAmount + $validated['amount_xaf'] > $parcel->price_xaf) {
                    throw ValidationException::withMessages(['amount_xaf' => 'Le montant dépasse le solde du colis.']);
                }
            }

            return Payment::query()->create([
                ...$validated,
                'created_by' => $request->user()->id,
                'reference' => (string) Str::ulid(),
                'paid_at' => ($validated['status'] ?? 'completed') === 'completed' ? now() : null,
            ]);
        });

        return response()->json($payment->load(['reservation.customer', 'parcel']), 201);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate(['status' => ['required', Rule::in(['completed', 'failed'])]]);
        $payment = DB::transaction(function () use ($validated, $id): Payment {
            $payment = Payment::query()->lockForUpdate()->findOrFail($id);

            if ($payment->status !== 'pending') {
                throw ValidationException::withMessages(['status' => 'Seul un paiement en attente peut être traité.']);
            }

            $payment->update([
                'status' => $validated['status'],
                'paid_at' => $validated['status'] === 'completed' ? now() : null,
            ]);

            return $payment;
        });

        return response()->json($payment);
    }
}
