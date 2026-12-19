<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agency;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DashboardWidgetController extends Controller
{
    public const AVAILABLE = [
        'revenue', 'reservations', 'expenses', 'profit', 'parcels', 'customers', 'trips',
        'revenue_chart', 'expenses_chart', 'reservations_chart', 'destinations',
        'tickets', 'driver_performance', 'passengers', 'finance_comparison', 'upcoming_trips',
    ];

    private const DEFAULT_WIDGETS = [
        'revenue', 'reservations', 'expenses', 'profit',
        'revenue_chart', 'expenses_chart', 'reservations_chart', 'destinations',
        'tickets', 'driver_performance', 'passengers', 'finance_comparison', 'upcoming_trips',
    ];

    public function show(Request $request): JsonResponse
    {
        $this->authorizePremium($request);
        $agency = Agency::query()->findOrFail($request->user()->agency_id);

        return response()->json([
            'available' => self::AVAILABLE,
            'widgets' => $agency->dashboard_widgets ?: self::DEFAULT_WIDGETS,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $this->authorizePremium($request);
        $validated = $request->validate([
            'widgets' => ['required', 'array', 'max:16'],
            'widgets.*' => ['required', 'string'],
        ]);

        $invalid = array_values(array_diff($validated['widgets'], self::AVAILABLE));
        if ($invalid !== []) {
            throw ValidationException::withMessages(['widgets' => 'Un ou plusieurs widgets ne sont pas disponibles.']);
        }

        $agency = Agency::query()->findOrFail($request->user()->agency_id);
        $agency->update(['dashboard_widgets' => array_values(array_unique($validated['widgets']))]);

        return response()->json(['widgets' => $agency->dashboard_widgets]);
    }

    private function authorizePremium(Request $request): void
    {
        $subscription = Subscription::query()
            ->withoutGlobalScopes()
            ->where('agency_id', $request->user()->agency_id)
            ->whereIn('status', ['active', 'trial'])
            ->where('ends_at', '>', now())
            ->with('plan')
            ->latest('ends_at')
            ->first();

        if (! $subscription || $subscription->plan?->slug !== 'premium') {
            abort(403, 'La personnalisation du tableau de bord est réservée à la formule Premium.');
        }
    }
}
