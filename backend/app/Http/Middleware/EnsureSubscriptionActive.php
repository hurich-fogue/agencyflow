<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSubscriptionActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $agency = $request->user()?->agency;

        if ($agency === null || $agency->status !== 'active') {
            return response()->json(['message' => 'Le compte de cette agence est suspendu.'], 402);
        }

        $subscription = $agency->subscriptions()
            ->whereIn('status', ['active', 'trial'])
            ->where('ends_at', '>', now())
            ->latest('ends_at')
            ->first();

        if ($subscription === null) {
            return response()->json(['message' => 'Aucun abonnement actif pour cette agence.'], 402);
        }

        return $next($request);
    }
}
