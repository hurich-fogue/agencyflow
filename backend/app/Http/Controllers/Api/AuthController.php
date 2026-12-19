<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agency;
use App\Models\Plan;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Auth\Events\PasswordReset;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'agency_name' => ['required', 'string', 'max:255'],
            'agency_email' => ['nullable', 'email', 'max:255'],
            'agency_phone' => ['nullable', 'string', 'max:32'],
            'city' => ['nullable', 'string', 'max:120'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
            'plan' => ['required', Rule::exists('plans', 'slug')->where('is_active', true)],
        ]);

        [$user] = DB::transaction(function () use ($validated): array {
            $agency = Agency::query()->create([
                'name' => $validated['agency_name'],
                'slug' => Str::slug($validated['agency_name']).'-'.Str::lower(Str::random(6)),
                'email' => $validated['agency_email'] ?? null,
                'phone' => $validated['agency_phone'] ?? null,
                'city' => $validated['city'] ?? null,
                'country' => 'CM',
                'status' => 'active',
            ]);
            $adminRole = Role::query()->where('slug', 'agency_admin')->firstOrFail();
            $user = User::query()->create([
                'agency_id' => $agency->id,
                'role_id' => $adminRole->id,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
                'is_active' => true,
            ]);
            $plan = Plan::query()->where('slug', $validated['plan'])->where('is_active', true)->firstOrFail();
            app(TenantContext::class)->setAgencyId((int) $agency->id);
            Subscription::query()->create([
                'plan_id' => $plan->id,
                'status' => 'trial',
                'starts_at' => now(),
                'ends_at' => now()->addDays($plan->duration_days),
            ]);

            return [$user];
        });

        return $this->tokenResponse($user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::query()->where('email', $credentials['email'])->first();

        if ($user === null || ! Hash::check($credentials['password'], $user->password) || ! $user->is_active) {
            return response()->json(['message' => 'Identifiants invalides ou compte désactivé.'], 401);
        }

        return $this->tokenResponse($user);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email', 'max:255']]);

        PasswordBroker::sendResetLink(['email' => $request->string('email')->toString()]);

        return response()->json([
            'message' => 'Si ce compte existe, un lien de réinitialisation a été envoyé.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
        ]);

        $status = PasswordBroker::reset(
            $credentials,
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();
                $user->tokens()->delete();
                event(new PasswordReset($user));
            },
        );

        if ($status !== PasswordBroker::PASSWORD_RESET) {
            return response()->json(['message' => 'Le lien est invalide ou a expiré.'], 422);
        }

        return response()->json(['message' => 'Votre mot de passe a été réinitialisé.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user()->load(['role.permissions', 'agency']));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Déconnexion réussie.']);
    }

    private function tokenResponse(User $user, int $status = 200): JsonResponse
    {
        $user->load(['role.permissions', 'agency']);

        return response()->json([
            'token' => $user->createToken('agencyflow', ['*'], now()->addDays(30))->plainTextToken,
            'user' => $user,
        ], $status);
    }
}
