<?php

namespace App\Support;

final class TenantContext
{
    private ?int $agencyId = null;

    public function setAgencyId(int $agencyId): void
    {
        $this->agencyId = $agencyId;
    }

    public function agencyId(): ?int
    {
        return $this->agencyId;
    }
}
