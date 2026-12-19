<?php

namespace Tests\Feature;

use App\Models\Vehicle;
use App\Support\TenantContext;
use Tests\TestCase;

class TenantScopeTest extends TestCase
{
    public function test_tenant_queries_fail_closed_without_an_agency_context(): void
    {
        $this->app->instance(TenantContext::class, new TenantContext);

        $this->assertStringContainsString('1 = 0', Vehicle::query()->toSql());
    }

    public function test_tenant_queries_are_limited_to_the_current_agency(): void
    {
        $tenant = new TenantContext;
        $tenant->setAgencyId(37);
        $this->app->instance(TenantContext::class, $tenant);

        $query = Vehicle::query();

        $this->assertContains(37, $query->getBindings());
        $this->assertStringContainsString('agency_id', $query->toSql());
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
    }
}
