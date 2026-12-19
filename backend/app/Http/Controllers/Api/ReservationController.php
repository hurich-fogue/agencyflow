<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ReservationTicketMail;
use App\Models\Reservation;
use App\Models\Ticket;
use App\Models\Trip;
use App\Services\TicketPdfService;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReservationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Reservation::query()->with(['trip', 'customer', 'parcel', 'tickets']);
        $search = trim((string) $request->query('search', ''));

        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder->where('code', 'like', '%'.addcslashes($search, '\\%_').'%')
                    ->orWhereHas('customer', fn (Builder $customer) => $customer->where('name', 'like', '%'.addcslashes($search, '\\%_').'%')
                        ->orWhere('phone', 'like', '%'.addcslashes($search, '\\%_').'%'));
            });
        }

        return response()->json($query->latest()->paginate(min(max($request->integer('per_page', 15), 1), 100)));
    }

    public function show(int $id): JsonResponse
    {
        return response()->json(Reservation::query()->with(['trip', 'customer', 'parcel', 'tickets', 'payments'])->findOrFail($id));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'trip_id' => ['required', Rule::exists('trips', 'id')->where('agency_id', app(TenantContext::class)->agencyId())],
            'customer_id' => ['required', Rule::exists('customers', 'id')->where('agency_id', app(TenantContext::class)->agencyId())],
            'parcel_id' => ['nullable', Rule::exists('parcels', 'id')->where('agency_id', app(TenantContext::class)->agencyId())],
            'seat_count' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'seat_number' => ['nullable', 'string', 'max:32'],
            'payment_method' => ['nullable', Rule::in(['cash', 'mobile_money', 'bank_transfer', 'card'])],
        ]);

        $reservation = DB::transaction(function () use ($validated, $request): Reservation {
            $trip = Trip::query()->lockForUpdate()->findOrFail($validated['trip_id']);

            if ($trip->status !== 'scheduled' || $trip->departure_at->isPast()) {
                throw ValidationException::withMessages(['trip_id' => 'Ce voyage n’est plus ouvert aux réservations.']);
            }

            $seatCount = $validated['seat_count'] ?? 1;
            $alreadyBooked = Reservation::query()
                ->where('trip_id', $trip->id)
                ->whereNotIn('status', ['cancelled'])
                ->sum('seat_count');

            if ($alreadyBooked + $seatCount > $trip->seats_total) {
                throw ValidationException::withMessages(['seat_count' => 'Il ne reste pas suffisamment de places.']);
            }

            $reservation = Reservation::query()->create([
                'trip_id' => $trip->id,
                'customer_id' => $validated['customer_id'],
                'parcel_id' => $validated['parcel_id'] ?? null,
                'created_by' => $request->user()->id,
                'code' => 'RSV-'.Str::upper(Str::random(10)),
                'seat_count' => $seatCount,
                'seat_number' => $validated['seat_number'] ?? null,
                'total_amount_xaf' => $trip->ticket_price_xaf * $seatCount,
                'status' => 'confirmed',
            ]);

            Ticket::query()->create([
                'reservation_id' => $reservation->id,
                'ticket_number' => 'TKT-'.Str::upper((string) Str::ulid()),
                'status' => 'valid',
                'issued_at' => now(),
            ]);

            if (! empty($validated['payment_method'])) {
                $reservation->payments()->create([
                    'agency_id' => app(TenantContext::class)->agencyId(),
                    'created_by' => $request->user()->id,
                    'reference' => (string) Str::ulid(),
                    'amount_xaf' => $reservation->total_amount_xaf,
                    'method' => $validated['payment_method'],
                    'status' => 'completed',
                    'paid_at' => now(),
                ]);
            }

            return $reservation;
        });

        $reservation->load(['agency', 'trip', 'customer', 'parcel', 'tickets', 'payments']);

        if ($reservation->customer->email) {
            try {
                $pdfPath = app(TicketPdfService::class)->generate($reservation);
                Mail::to($reservation->customer->email)->send(new ReservationTicketMail($reservation, $pdfPath));
                app(TicketPdfService::class)->remove($pdfPath);
            } catch (Throwable $exception) {
                report($exception);
            }
        }

        return response()->json($reservation, 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => ['sometimes', 'required', Rule::exists('customers', 'id')->where('agency_id', app(TenantContext::class)->agencyId())],
            'seat_count' => ['sometimes', 'required', 'integer', 'min:1', 'max:10'],
        ]);

        $reservation = DB::transaction(function () use ($validated, $id): Reservation {
            $reservation = Reservation::query()->lockForUpdate()->findOrFail($id);

            if ($reservation->status === 'cancelled') {
                throw ValidationException::withMessages(['reservation' => 'Une réservation annulée ne peut pas être modifiée.']);
            }

            $trip = Trip::query()->lockForUpdate()->findOrFail($reservation->trip_id);
            $seatCount = $validated['seat_count'] ?? $reservation->seat_count;

            if ($seatCount !== $reservation->seat_count
                && $reservation->payments()->whereIn('status', ['pending', 'completed'])->exists()) {
                throw ValidationException::withMessages([
                    'seat_count' => 'Le nombre de places ne peut pas être modifié après l’enregistrement d’un paiement.',
                ]);
            }

            $otherSeats = Reservation::query()
                ->where('trip_id', $trip->id)
                ->where('id', '!=', $reservation->id)
                ->whereNotIn('status', ['cancelled'])
                ->sum('seat_count');

            if ($otherSeats + $seatCount > $trip->seats_total) {
                throw ValidationException::withMessages(['seat_count' => 'Il ne reste pas suffisamment de places.']);
            }

            $reservation->fill($validated);
            $reservation->seat_count = $seatCount;
            $reservation->total_amount_xaf = $trip->ticket_price_xaf * $seatCount;
            $reservation->save();

            return $reservation;
        });

        return response()->json($reservation->load(['trip', 'customer', 'tickets']));
    }

    public function cancel(int $id): JsonResponse
    {
        $reservation = DB::transaction(function () use ($id): Reservation {
            $reservation = Reservation::query()->lockForUpdate()->findOrFail($id);

            if ($reservation->status === 'cancelled') {
                return $reservation;
            }

            $reservation->update(['status' => 'cancelled']);
            $reservation->tickets()->where('status', 'valid')->update(['status' => 'void']);
            $reservation->payments()->where('status', 'completed')->update(['status' => 'refunded']);
            $reservation->payments()->where('status', 'pending')->update(['status' => 'failed']);

            return $reservation;
        });

        return response()->json(['message' => 'Réservation annulée.', 'reservation' => $reservation->load('tickets')]);
    }

    public function ticket(int $id): JsonResponse
    {
        $reservation = Reservation::query()->with(['trip', 'customer', 'parcel', 'tickets'])->findOrFail($id);

        if ($reservation->status === 'cancelled') {
            abort(404, 'Le billet de cette réservation n’est plus valide.');
        }

        return response()->json($reservation);
    }

    public function downloadTicket(int $id)
    {
        $reservation = Reservation::query()->with(['agency', 'trip', 'customer', 'parcel', 'tickets'])->findOrFail($id);

        if ($reservation->status === 'cancelled') {
            abort(404, 'Le billet de cette réservation n’est plus valide.');
        }

        $pdfPath = app(TicketPdfService::class)->generate($reservation);

        return response()->download(
            $pdfPath,
            'ticket-'.$reservation->code.'.pdf',
            ['Content-Type' => 'application/pdf'],
        )->deleteFileAfterSend(true);
    }
}
