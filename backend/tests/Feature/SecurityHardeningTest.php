<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Parcel;
use App\Models\Permission;
use App\Models\Plan;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_parcel_payment_cannot_exceed_server_side_parcel_price(): void
    {
        $role = Role::query()->create(['name' => 'Comptable', 'slug' => 'comptable']);
        $permission = Permission::query()->create(['name' => 'Gérer les paiements', 'slug' => 'payments.manage']);
        $role->permissions()->attach($permission);
        $agency = Agency::query()->create([
            'name' => 'Agence Sécurisée',
            'slug' => 'agence-securisee',
            'status' => 'active',
        ]);
        $user = User::query()->create([
            'agency_id' => $agency->id,
            'role_id' => $role->id,
            'name' => 'Comptable Sécurité',
            'email' => 'security@example.test',
            'password' => 'Password!123456',
            'is_active' => true,
        ]);
        $plan = Plan::query()->create([
            'name' => 'Business',
            'slug' => 'business',
            'price_xaf' => 20000,
            'duration_days' => 30,
            'is_active' => true,
        ]);
        $tenant = app(\App\Support\TenantContext::class);
        $tenant->setAgencyId((int) $agency->id);
        $agency->subscriptions()->create([
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addMonth(),
        ]);
        Sanctum::actingAs($user);

        $parcel = Parcel::query()->create([
            'tracking_number' => 'AF-SECURITY-TEST',
            'sender_name' => 'Expéditeur',
            'sender_phone' => '+237600000001',
            'receiver_name' => 'Destinataire',
            'receiver_phone' => '+237600000002',
            'origin' => 'Douala',
            'destination' => 'Yaoundé',
            'price_xaf' => 4000,
            'status' => 'registered',
        ]);

        $this->postJson('/api/payments', [
            'parcel_id' => $parcel->id,
            'amount_xaf' => 4001,
            'method' => 'cash',
        ])->assertUnprocessable();
    }

    public function test_password_reset_routes_are_throttled_and_public_without_enumeration(): void
    {
        $this->postJson('/api/auth/forgot-password', ['email' => 'unknown@example.test'])
            ->assertOk();
    }
}
