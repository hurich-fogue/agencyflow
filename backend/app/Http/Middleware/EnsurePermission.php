<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();
        $required = $permission;

        if (in_array($request->method(), ['GET', 'HEAD'], true) && str_ends_with($permission, '.manage')) {
            $required = substr($permission, 0, -strlen('.manage')).'.view';
        }

        $allowed = $user?->hasPermission($required)
            || ($required !== $permission && $user?->hasPermission($permission));

        if (! $allowed) {
            return response()->json(['message' => 'Vous n’avez pas la permission requise.'], 403);
        }

        return $next($request);
    }
}
