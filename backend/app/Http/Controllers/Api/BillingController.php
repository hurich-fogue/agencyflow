<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agency;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BillingController extends Controller
{
    public function plans(): JsonResponse
    {
        return response()->json(Plan::query()->where('is_active', true)->orderBy('price_xaf')->get());
    }

    public function current(): JsonResponse
    {
        $subscription = Subscription::query()
            ->whereIn('status', ['active', 'trial'])
            ->with(['plan', 'payments' => fn ($query) => $query->where('status', 'completed')->latest('paid_at')])
            ->latest('ends_at')
            ->first();

        return response()->json($subscription);
    }

    public function subscriptions(Request $request): JsonResponse
    {
        return response()->json(Subscription::query()
            ->with(['plan', 'payments' => fn ($query) => $query->where('status', 'completed')->latest('paid_at')])
            ->latest('starts_at')
            ->paginate(min(max($request->integer('per_page', 15), 1), 100)));
    }

    public function payments(Request $request): JsonResponse
    {
        return response()->json(Payment::query()
            ->whereNotNull('subscription_id')
            ->with('subscription.plan')
            ->latest('paid_at')
            ->paginate(min(max($request->integer('per_page', 15), 1), 100)));
    }

    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan' => ['required', Rule::exists('plans', 'slug')->where('is_active', true)],
            'method' => ['required', Rule::in(['cash', 'mobile_money', 'bank_transfer', 'card'])],
        ]);

        $subscription = DB::transaction(function () use ($validated, $request): Subscription {
            $agency = Agency::query()->lockForUpdate()->findOrFail($request->user()->agency_id);

            if ($agency->status !== 'active') {
                abort(403, 'Seul le super administrateur peut réactiver une agence suspendue.');
            }

            if (Subscription::query()->where('status', 'pending')->exists()) {
                abort(409, 'Une demande d’abonnement est déjà en attente de confirmation.');
            }

            $plan = Plan::query()->where('slug', $validated['plan'])->where('is_active', true)->firstOrFail();
            $subscription = Subscription::query()->create([
                'plan_id' => $plan->id,
                'status' => 'pending',
                'starts_at' => now(),
                'ends_at' => now()->addDays($plan->duration_days),
            ]);
            Payment::query()->create([
                'subscription_id' => $subscription->id,
                'created_by' => $request->user()->id,
                'reference' => (string) Str::ulid(),
                'amount_xaf' => $plan->price_xaf,
                'method' => $validated['method'],
                'status' => 'pending',
            ]);

            return $subscription->load('plan');
        });

        return response()->json($subscription, 201);
    }
}
