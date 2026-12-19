<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DashboardWidgetController;
use App\Http\Controllers\Api\DriverAvailabilityController;
use App\Http\Controllers\Api\DriverController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\MessagingController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ParcelController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ReservationController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Controllers\Api\TripController;
use App\Http\Controllers\Api\UserManagementController;
use App\Http\Controllers\Api\VehicleController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,15');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,15');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:3,15');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,15');
    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::get('/billing/plans', [BillingController::class, 'plans']);

Route::middleware(['auth:sanctum', 'tenant'])->group(function (): void {
    Route::get('/billing/subscription', [BillingController::class, 'current']);
    Route::get('/billing/subscriptions', [BillingController::class, 'subscriptions']);
    Route::get('/billing/payments', [BillingController::class, 'payments'])->middleware('permission:billing.manage');
    Route::post('/billing/subscribe', [BillingController::class, 'subscribe'])->middleware('permission:billing.manage');
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'markRead']);

    Route::middleware('subscription.active')->group(function (): void {
        Route::get('/dashboard', DashboardController::class)->middleware('permission:dashboard.view');
        Route::get('/dashboard/widgets', [DashboardWidgetController::class, 'show'])->middleware('permission:dashboard.view');
        Route::put('/dashboard/widgets', [DashboardWidgetController::class, 'update'])->middleware('permission:dashboard.view');
        Route::get('/messages/staff', [MessagingController::class, 'staff']);
        Route::get('/messages/conversations', [MessagingController::class, 'index']);
        Route::post('/messages/conversations', [MessagingController::class, 'store']);
        Route::get('/messages/conversations/{id}/messages', [MessagingController::class, 'messages']);
        Route::patch('/messages/conversations/{id}/read', [MessagingController::class, 'markRead']);
        Route::post('/messages/conversations/{id}/messages', [MessagingController::class, 'send']);

        Route::apiResource('vehicles', VehicleController::class)->middleware('permission:vehicles.manage');
        Route::apiResource('drivers', DriverController::class)->middleware('permission:drivers.manage');
        Route::get('/drivers/{driverId}/trips', [DriverController::class, 'trips'])->middleware('permission:drivers.view');
        Route::get('/drivers/{driverId}/availability', [DriverAvailabilityController::class, 'index'])->middleware('permission:drivers.view');
        Route::post('/drivers/{driverId}/availability', [DriverAvailabilityController::class, 'store'])->middleware('permission:drivers.manage');
        Route::delete('/drivers/{driverId}/availability/{id}', [DriverAvailabilityController::class, 'destroy'])->middleware('permission:drivers.manage');
        Route::get('/trips', [TripController::class, 'index'])->middleware('permission:trips.view');
        Route::get('/trips/{trip}', [TripController::class, 'show'])->middleware('permission:trips.view');
        Route::post('/trips', [TripController::class, 'store'])->middleware('permission:trips.manage');
        Route::match(['put', 'patch'], '/trips/{trip}', [TripController::class, 'update'])->middleware('permission:trips.manage');
        Route::delete('/trips/{trip}', [TripController::class, 'destroy'])->middleware('permission:trips.manage');
        Route::get('/reservations/{id}/ticket', [ReservationController::class, 'ticket'])->middleware('permission:reservations.view');
        Route::get('/reservations/{id}/ticket/download', [ReservationController::class, 'downloadTicket'])->middleware('permission:reservations.view');
        Route::patch('/reservations/{id}/cancel', [ReservationController::class, 'cancel'])->middleware('permission:reservations.manage');
        Route::get('/reservations', [ReservationController::class, 'index'])->middleware('permission:reservations.view');
        Route::post('/reservations', [ReservationController::class, 'store'])->middleware('permission:reservations.manage');
        Route::get('/reservations/{id}', [ReservationController::class, 'show'])->middleware('permission:reservations.view');
        Route::match(['put', 'patch'], '/reservations/{id}', [ReservationController::class, 'update'])->middleware('permission:reservations.manage');
        Route::get('/parcels/{id}/tracking', [ParcelController::class, 'tracking'])->middleware('permission:parcels.view');
        Route::patch('/parcels/{id}/status', [ParcelController::class, 'changeStatus'])->middleware('permission:parcels.manage');
        Route::apiResource('parcels', ParcelController::class)->middleware('permission:parcels.manage');
        Route::apiResource('customers', CustomerController::class)->middleware('permission:customers.manage');
        Route::get('/customers/{id}/history', [CustomerController::class, 'history'])->middleware('permission:customers.view');
        Route::apiResource('expenses', ExpenseController::class)->middleware('permission:expenses.manage');

        Route::get('/payments', [PaymentController::class, 'index'])->middleware('permission:payments.view');
        Route::post('/payments', [PaymentController::class, 'store'])->middleware('permission:payments.manage');
        Route::patch('/payments/{id}/status', [PaymentController::class, 'updateStatus'])->middleware('permission:payments.manage');
        Route::get('/reports/financial', [ReportController::class, 'financial'])->middleware('permission:reports.view');

        Route::apiResource('users', UserManagementController::class)->except(['show'])->middleware('permission:users.manage');
    });
});

Route::prefix('super-admin')
    ->middleware(['auth:sanctum', 'super_admin'])
    ->group(function (): void {
        Route::get('/agencies', [SuperAdminController::class, 'index']);
        Route::patch('/agencies/{id}/status', [SuperAdminController::class, 'updateStatus']);
        Route::patch('/subscription-payments/{id}/status', [SuperAdminController::class, 'updateSubscriptionPayment']);
    });
