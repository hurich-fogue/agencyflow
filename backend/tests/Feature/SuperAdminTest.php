<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_search_and_filter_agencies(): void
    {
        $role = Role::query()->create(['name' => 'Super administrateur', 'slug' => 'super_admin']);
        $user = User::query()->create([
            'name' => 'Platform Admin',
            'email' => 'platform@example.test',
            'password' => 'password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        Sanctum::actingAs($user);

        $activeAgency = Agency::query()->create([
            'name' => 'Voyages Douala',
            'slug' => 'voyages-douala',
            'city' => 'Douala',
            'status' => 'active',
        ]);
        $suspendedAgency = Agency::query()->create([
            'name' => 'Voyages Yaoundé',
            'slug' => 'voyages-yaounde',
            'city' => 'Yaoundé',
            'status' => 'suspended',
        ]);
        User::query()->create([
            'agency_id' => $activeAgency->id,
            'name' => 'Agency User',
            'email' => 'agency-user@example.test',
            'password' => 'password',
            'is_active' => true,
        ]);

        $this->getJson('/api/super-admin/agencies?search=Douala&status=active')
            ->assertOk()
            ->assertJsonPath('agencies_list.total', 1)
            ->assertJsonPath('agencies_list.data.0.id', $activeAgency->id)
            ->assertJsonPath('stats.agency_users', 1)
            ->assertJsonPath('stats.agencies', 2);

        $this->getJson('/api/super-admin/agencies?status=suspended')
            ->assertOk()
            ->assertJsonPath('agencies_list.total', 1)
            ->assertJsonPath('agencies_list.data.0.id', $suspendedAgency->id);
        $this->getJson('/api/super-admin/agencies?status=invalid')
            ->assertUnprocessable();
    }

    public function test_agency_user_cannot_access_super_admin_features(): void
    {
        $role = Role::query()->create(['name' => 'Administrateur d’agence', 'slug' => 'agency_admin']);
        $user = User::query()->create([
            'name' => 'Agency Admin',
            'email' => 'agency-admin@example.test',
            'password' => 'password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        Sanctum::actingAs($user);

        $this->getJson('/api/super-admin/agencies')->assertForbidden();
    }
}
