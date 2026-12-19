<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agency;
use App\Models\Payment;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SuperAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['active', 'suspended'])],
        ]);
        $agencies = Agency::query()
            ->withCount('users')
            ->with(['subscriptions' => fn ($query) => $query->withoutGlobalScopes()->with('plan')->latest('ends_at')->limit(1)])
            ->when(filled($filters['search'] ?? null), function ($query) use ($filters): void {
                $search = '%'.trim($filters['search']).'%';
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', $search)
                        ->orWhere('email', 'like', $search)
                        ->orWhere('city', 'like', $search);
                });
            })
            ->when(filled($filters['status'] ?? null), fn ($query) => $query->where('status', $filters['status']))
            ->latest()
            ->paginate(min(max($request->integer('per_page', 20), 1), 100));

        return response()->json([
            'stats' => [
                'agencies' => Agency::query()->count(),
                'active_agencies' => Agency::query()->where('status', 'active')->count(),
                'suspended_agencies' => Agency::query()->where('status', 'suspended')->count(),
                'agency_users' => DB::table('users')->whereNotNull('agency_id')->count(),
                'expiring_subscriptions' => DB::table('subscriptions')
                    ->whereIn('status', ['active', 'trial'])
                    ->whereBetween('ends_at', [now(), now()->addDays(7)])
                    ->count(),
                'monthly_recurring_revenue_xaf' => (int) DB::table('subscriptions')
                    ->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
                    ->where('subscriptions.status', 'active')
                    ->where('subscriptions.ends_at', '>', now())
                    ->sum('plans.price_xaf'),
            ],
            'agencies_list' => $agencies,
            'pending_payments' => Payment::query()
                ->withoutGlobalScopes()
                ->whereNotNull('subscription_id')
                ->where('status', 'pending')
                ->with([
                    'agency:id,name',
                    'subscription' => fn ($query) => $query->withoutGlobalScopes()->with('plan'),
                ])
                ->latest()
                ->limit(20)
                ->get(),
            'recent_subscription_payments' => Payment::query()
                ->withoutGlobalScopes()
                ->whereNotNull('subscription_id')
                ->with([
                    'agency:id,name',
                    'subscription' => fn ($query) => $query->withoutGlobalScopes()->with('plan'),
                ])
                ->latest()
                ->limit(20)
                ->get(),
        ]);
    }

    public function updateSubscriptionPayment(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate(['status' => ['required', Rule::in(['completed', 'failed'])]]);
        $payment = DB::transaction(function () use ($validated, $id): Payment {
            $payment = Payment::query()
                ->withoutGlobalScopes()
                ->whereNotNull('subscription_id')
                ->lockForUpdate()
                ->findOrFail($id);

            if ($payment->status !== 'pending') {
                abort(409, 'Ce paiement a déjà été traité.');
            }

            $subscription = Subscription::query()
                ->withoutGlobalScopes()
                ->lockForUpdate()
                ->findOrFail($payment->subscription_id);

            if ($validated['status'] === 'completed') {
                DB::table('subscriptions')
                    ->where('agency_id', $subscription->agency_id)
                    ->whereIn('status', ['active', 'trial'])
                    ->update(['status' => 'replaced']);
                $plan = $subscription->plan;
                $subscription->update([
                    'status' => 'active',
                    'starts_at' => now(),
                    'ends_at' => now()->addDays($plan->duration_days),
                ]);
                $payment->update(['status' => 'completed', 'paid_at' => now()]);
            } else {
                $subscription->update(['status' => 'failed']);
                $payment->update(['status' => 'failed']);
            }

            return $payment;
        });

        return response()->json($payment->load([
            'agency:id,name',
            'subscription' => fn ($query) => $query->withoutGlobalScopes()->with('plan'),
        ]));
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate(['status' => ['required', Rule::in(['active', 'suspended'])]]);
        $agency = DB::transaction(function () use ($id, $validated): Agency {
            $agency = Agency::query()->lockForUpdate()->findOrFail($id);
            $agency->update(['status' => $validated['status']]);

            if ($validated['status'] === 'suspended') {
                DB::table('subscriptions')->where('agency_id', $agency->id)->whereIn('status', ['active', 'trial'])->update(['status' => 'suspended']);
            } else {
                DB::table('subscriptions')
                    ->where('agency_id', $agency->id)
                    ->where('status', 'suspended')
                    ->where('ends_at', '>', now())
                    ->update(['status' => 'active']);
            }

            return $agency;
        });

        return response()->json($agency->fresh());
    }
}
