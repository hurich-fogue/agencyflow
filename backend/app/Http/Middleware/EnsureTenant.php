<?php

namespace App\Http\Middleware;

use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || $user->agency_id === null || ! $user->is_active) {
            abort(403, 'Un compte d’agence actif est requis.');
        }

        app(TenantContext::class)->setAgencyId((int) $user->agency_id);

        return $next($request);
    }
}
