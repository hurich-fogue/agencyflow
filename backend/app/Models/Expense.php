<?php

namespace App\Models;

class Expense extends TenantModel
{
    protected $fillable = ['created_by', 'category', 'description', 'amount_xaf', 'spent_at'];

    protected function casts(): array
    {
        return ['spent_at' => 'date'];
    }
}
