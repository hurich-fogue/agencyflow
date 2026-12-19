<?php

namespace App\Http\Controllers\Api;

use App\Models\Expense;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExpenseController extends TenantCrudController
{
    public function store(Request $request): JsonResponse
    {
        $expense = Expense::query()->create([
            ...$request->validate($this->rules()),
            'created_by' => $request->user()->id,
        ]);

        return response()->json($expense, 201);
    }

    protected function modelClass(): string
    {
        return Expense::class;
    }

    protected function searchColumns(): array
    {
        return ['category', 'description'];
    }

    protected function rules(?int $id = null): array
    {
        return [
            'category' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:255'],
            'amount_xaf' => ['required', 'integer', 'min:1'],
            'spent_at' => ['required', 'date'],
        ];
    }
}
