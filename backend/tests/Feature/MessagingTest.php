<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MessagingTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_exchange_private_messages_only_within_their_agency(): void
    {
        $plan = Plan::query()->create([
            'name' => 'Business',
            'slug' => 'business',
            'price_xaf' => 20000,
            'duration_days' => 30,
            'is_active' => true,
        ]);
        [$agency, $alice, $bob] = $this->createAgencyWithUsers('douala', $plan);
        [, , $outsider] = $this->createAgencyWithUsers('yaounde', $plan);
        $this->setTenant($agency);

        Sanctum::actingAs($alice);
        $this->postJson('/api/messages/conversations', ['recipient_id' => $outsider->id])
            ->assertNotFound();

        $created = $this->postJson('/api/messages/conversations', ['recipient_id' => $bob->id])
            ->assertCreated()
            ->assertJsonPath('contact.id', $bob->id);
        $conversationId = $created->json('id');

        $this->postJson('/api/messages/conversations', ['recipient_id' => $bob->id])
            ->assertCreated()
            ->assertJsonPath('id', $conversationId);

        $this->postJson("/api/messages/conversations/{$conversationId}/messages", ['body' => 'Bonjour, peux-tu confirmer le départ ?'])
            ->assertCreated()
            ->assertJsonPath('recipient_id', $bob->id);

        Sanctum::actingAs($bob);
        $this->getJson('/api/messages/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.unread_count', 1);
        $this->getJson("/api/messages/conversations/{$conversationId}/messages")
            ->assertOk()
            ->assertJsonPath('data.0.body', 'Bonjour, peux-tu confirmer le départ ?');
        $this->patchJson("/api/messages/conversations/{$conversationId}/read")->assertOk();
        $this->getJson('/api/messages/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.unread_count', 0);

        Sanctum::actingAs($outsider);
        $this->getJson("/api/messages/conversations/{$conversationId}/messages")
            ->assertNotFound();
    }

    /**
     * @return array{Agency, User, User}
     */
    private function createAgencyWithUsers(string $slug, Plan $plan): array
    {
        $agency = Agency::query()->create([
            'name' => ucfirst($slug),
            'slug' => $slug,
            'status' => 'active',
        ]);
        $this->setTenant($agency);
        $alice = User::query()->create([
            'agency_id' => $agency->id,
            'name' => 'Alex Staff',
            'email' => "alex@{$slug}.test",
            'password' => 'password',
            'is_active' => true,
        ]);
        $bob = User::query()->create([
            'agency_id' => $agency->id,
            'name' => 'Boris Staff',
            'email' => "boris@{$slug}.test",
            'password' => 'password',
            'is_active' => true,
        ]);
        Subscription::query()->create([
            'plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addMonth(),
        ]);

        return [$agency, $alice, $bob];
    }

    private function setTenant(Agency $agency): void
    {
        $tenant = new TenantContext;
        $tenant->setAgencyId((int) $agency->id);
        $this->app->instance(TenantContext::class, $tenant);
    }
}
