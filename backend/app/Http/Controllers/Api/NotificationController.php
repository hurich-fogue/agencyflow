<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AgencyNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $notifications = AgencyNotification::query()
            ->where('user_id', $request->user()->id)
            ->where('agency_id', $request->user()->agency_id)
            ->latest('created_at')
            ->paginate(min(max($request->integer('per_page', 20), 1), 100));

        return response()->json($notifications);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $notification = AgencyNotification::query()
            ->where('id', $id)
            ->where('user_id', $request->user()->id)
            ->where('agency_id', $request->user()->agency_id)
            ->firstOrFail();
        $notification->update(['read_at' => now()]);

        return response()->json($notification);
    }
}
