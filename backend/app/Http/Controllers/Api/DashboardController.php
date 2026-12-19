<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\Expense;
use App\Models\Parcel;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Trip;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $agencyId = app(TenantContext::class)->agencyId();
        $start = now()->startOfMonth()->subMonths(11);
        $end = now()->endOfMonth();
        $monthlyLabels = collect(range(0, 11))
            ->map(fn (int $offset): Carbon => $start->copy()->addMonths($offset));

        $operationalPayments = Payment::query()->where('status', 'completed')->whereNull('subscription_id');
        $revenue = $this->monthlySums(clone $operationalPayments, 'paid_at', 'amount_xaf', $start, $end);
        $monthlyReservations = $this->monthlySums(Reservation::query()->whereNotIn('status', ['cancelled']), 'created_at', 'seat_count', $start, $end);
        $reservationCounts = $this->monthlyCounts(Reservation::query()->whereNotIn('status', ['cancelled']), 'created_at', $start, $end);
        $monthlyExpenses = $this->monthlySums(Expense::query(), 'spent_at', 'amount_xaf', $start, $end);

        $revenueTotal = (int) $operationalPayments->sum('amount_xaf');
        $expensesTotal = (int) Expense::query()->sum('amount_xaf');
        $passengers = (int) Reservation::query()->whereNotIn('status', ['cancelled'])->sum('seat_count');
        $upcomingTrips = Trip::query()->where('status', 'scheduled')->where('departure_at', '>=', now())->get(['id', 'seats_total']);
        $bookedSeats = (int) Reservation::query()
            ->whereIn('trip_id', $upcomingTrips->pluck('id'))
            ->whereNotIn('status', ['cancelled'])
            ->sum('seat_count');
        $availableSeats = max(0, (int) $upcomingTrips->sum('seats_total') - $bookedSeats);
        $upcomingTripList = Trip::query()
            ->with(['driver:id,name', 'vehicle:id,registration_number'])
            ->withSum([
                'reservations as booked_seats' => fn ($query) => $query->whereNotIn('status', ['cancelled']),
            ], 'seat_count')
            ->where('status', 'scheduled')
            ->where('departure_at', '>=', now())
            ->orderBy('departure_at')
            ->limit(5)
            ->get(['id', 'code', 'driver_id', 'vehicle_id', 'origin', 'destination', 'departure_at', 'ticket_price_xaf', 'seats_total', 'status']);

        $expensesByCategory = Expense::query()
            ->select('category', DB::raw('SUM(amount_xaf) as total'))
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row): array => ['category' => $row->category, 'amount' => (int) $row->total]);

        $driverPerformance = DB::table('drivers as d')
            ->leftJoin('trips as t', function ($join): void {
                $join->on('t.driver_id', '=', 'd.id')->on('t.agency_id', '=', 'd.agency_id');
            })
            ->leftJoin('reservations as r', function ($join): void {
                $join->on('r.trip_id', '=', 't.id')
                    ->on('r.agency_id', '=', 't.agency_id')
                    ->where('r.status', '!=', 'cancelled');
            })
            ->where('d.agency_id', $agencyId)
            ->where('d.status', 'active')
            ->select('d.name as driver')
            ->selectRaw('COUNT(DISTINCT t.id) as trips')
            ->selectRaw('COALESCE(SUM(r.seat_count), 0) as passengers')
            ->groupBy('d.id', 'd.name')
            ->orderByDesc('passengers')
            ->limit(8)
            ->get();

        $destinations = DB::table('trips as t')
            ->leftJoin('reservations as r', function ($join): void {
                $join->on('r.trip_id', '=', 't.id')
                    ->on('r.agency_id', '=', 't.agency_id')
                    ->where('r.status', '!=', 'cancelled');
            })
            ->where('t.agency_id', $agencyId)
            ->select('t.destination')
            ->selectRaw('COUNT(r.id) as bookings')
            ->selectRaw('COALESCE(SUM(r.seat_count), 0) as passengers')
            ->groupBy('t.destination')
            ->havingRaw('COUNT(r.id) > 0')
            ->orderByDesc('bookings')
            ->limit(8)
            ->get();

        $monthRows = $monthlyLabels->map(function (Carbon $month) use ($revenue, $monthlyReservations, $monthlyExpenses): array {
            $key = $month->format('Y-n');
            $monthRevenue = $revenue[$key] ?? 0;
            $monthExpenses = $monthlyExpenses[$key] ?? 0;

            return [
                'month' => $month->format('m/Y'),
                'revenue' => $monthRevenue,
                'reservations' => $reservationCounts[$key] ?? 0,
                'passengers' => $monthlyReservations[$key] ?? 0,
                'expenses' => $monthExpenses,
            ];
        });

        return response()->json([
            'stats' => [
                'reservations' => Reservation::query()->whereNotIn('status', ['cancelled'])->count(),
                'passengers' => $passengers,
                'parcels' => Parcel::query()->count(),
                'revenue_xaf' => $revenueTotal,
                'expenses_xaf' => $expensesTotal,
                'profit_xaf' => $revenueTotal - $expensesTotal,
                'trips' => $upcomingTrips->count(),
                'active_drivers' => Driver::query()->where('status', 'active')->count(),
                'customers' => Customer::query()->count(),
            ],
            'upcoming_trips' => $upcomingTripList->map(fn (Trip $trip): array => [
                'id' => $trip->id,
                'code' => $trip->code,
                'origin' => $trip->origin,
                'destination' => $trip->destination,
                'departure_at' => $trip->departure_at?->toIso8601String(),
                'driver' => $trip->driver?->name,
                'vehicle' => $trip->vehicle?->registration_number,
                'ticket_price_xaf' => (int) $trip->ticket_price_xaf,
                'seats_available' => max(0, (int) $trip->seats_total - (int) $trip->booked_seats),
                'status' => $trip->status,
            ]),
            'charts' => [
                'revenue' => $monthRows->map(fn (array $row): array => ['month' => $row['month'], 'revenue' => $row['revenue']]),
                'reservations' => $monthRows->map(fn (array $row): array => ['month' => $row['month'], 'reservations' => $row['reservations']]),
                'expenses_by_category' => $expensesByCategory,
                'tickets' => [['name' => 'Vendus', 'value' => $bookedSeats], ['name' => 'Disponibles', 'value' => $availableSeats]],
                'driver_performance' => $driverPerformance,
                'passengers' => $monthRows->map(fn (array $row): array => ['month' => $row['month'], 'passengers' => $row['passengers']]),
                'finance_comparison' => $monthRows->map(fn (array $row): array => [
                    'month' => $row['month'],
                    'revenue' => $row['revenue'],
                    'expenses' => $row['expenses'],
                ]),
                'destinations' => $destinations,
            ],
        ]);
    }

    private function monthlySums($query, string $dateColumn, string $sumColumn, Carbon $start, Carbon $end): array
    {
        [$year, $month] = $this->monthExpressions($dateColumn);

        return $query
            ->whereBetween($dateColumn, [$start, $end])
            ->selectRaw("{$year} as year, {$month} as month, SUM({$sumColumn}) as total")
            ->groupByRaw("{$year}, {$month}")
            ->get()
            ->mapWithKeys(fn ($row): array => [sprintf('%d-%d', $row->year, $row->month) => (int) $row->total])
            ->all();
    }

    private function monthlyCounts($query, string $dateColumn, Carbon $start, Carbon $end): array
    {
        [$year, $month] = $this->monthExpressions($dateColumn);

        return $query
            ->whereBetween($dateColumn, [$start, $end])
            ->selectRaw("{$year} as year, {$month} as month, COUNT(*) as total")
            ->groupByRaw("{$year}, {$month}")
            ->get()
            ->mapWithKeys(fn ($row): array => [sprintf('%d-%d', $row->year, $row->month) => (int) $row->total])
            ->all();
    }

    private function monthExpressions(string $dateColumn): array
    {
        if (DB::connection()->getDriverName() === 'sqlite') {
            return [
                "CAST(strftime('%Y', {$dateColumn}) AS INTEGER)",
                "CAST(strftime('%m', {$dateColumn}) AS INTEGER)",
            ];
        }

        return ["YEAR({$dateColumn})", "MONTH({$dateColumn})"];
    }
}
