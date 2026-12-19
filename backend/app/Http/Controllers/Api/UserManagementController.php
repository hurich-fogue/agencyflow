<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $users = User::query()
            ->where('agency_id', app(TenantContext::class)->agencyId())
            ->with('role:id,name,slug')
            ->latest()
            ->paginate(min(max($request->integer('per_page', 15), 1), 100));

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'string', 'min:10'],
            'role' => ['required', 'string', 'exists:roles,slug', 'not_in:super_admin'],
        ]);
        $role = Role::query()->where('slug', $validated['role'])->where('slug', '!=', 'super_admin')->firstOrFail();
        $user = User::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role_id' => $role->id,
            'agency_id' => app(TenantContext::class)->agencyId(),
            'is_active' => true,
        ]);

        return response()->json($user->load('role:id,name,slug'), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $this->agencyUser($id);
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'password' => ['sometimes', 'required', 'string', 'min:10'],
            'role' => ['sometimes', 'required', 'string', 'exists:roles,slug', 'not_in:super_admin'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['role'])) {
            $validated['role_id'] = Role::query()->where('slug', $validated['role'])->where('slug', '!=', 'super_admin')->firstOrFail()->id;
            unset($validated['role']);
        }

        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        $user->update($validated);

        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        return response()->json($user->fresh()->load('role:id,name,slug'));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $this->agencyUser($id);

        if ($user->is($request->user())) {
            return response()->json(['message' => 'Vous ne pouvez pas désactiver votre propre compte.'], 422);
        }

        $user->update(['is_active' => false]);
        $user->tokens()->delete();

        return response()->json(['message' => 'Utilisateur désactivé.']);
    }

    private function agencyUser(int $id): User
    {
        return User::query()
            ->where('agency_id', app(TenantContext::class)->agencyId())
            ->findOrFail($id);
    }
}
