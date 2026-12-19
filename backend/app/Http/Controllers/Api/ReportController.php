<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReportController extends Controller
{
    public function financial(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);
        $from = isset($validated['from'])
            ? Carbon::parse($validated['from'])->startOfDay()
            : now()->startOfMonth();
        $to = isset($validated['to'])
            ? Carbon::parse($validated['to'])->endOfDay()
            : now()->endOfDay();
        $revenue = (int) Payment::query()
            ->where('status', 'completed')
            ->whereNull('subscription_id')
            ->whereBetween('paid_at', [$from, $to])
            ->sum('amount_xaf');
        $expenses = (int) Expense::query()->whereBetween('spent_at', [$from, $to])->sum('amount_xaf');
        $expenseCategories = Expense::query()
            ->whereBetween('spent_at', [$from, $to])
            ->select('category')
            ->selectRaw('SUM(amount_xaf) as total')
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row): array => ['category' => $row->category, 'amount_xaf' => (int) $row->total]);

        return response()->json([
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'revenue_xaf' => $revenue,
            'expenses_xaf' => $expenses,
            'profit_xaf' => $revenue - $expenses,
            'expenses_by_category' => $expenseCategories,
        ]);
    }
}
