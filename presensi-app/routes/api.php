<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\LeaveRequestController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PushDeviceController;
use App\Http\Controllers\WorkScheduleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware(['auth:sanctum', 'account.approved', 'throttle:120,1'])->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::patch('me', [AuthController::class, 'update']);
        Route::put('me/password', [AuthController::class, 'password']);
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('dashboard', DashboardController::class);
        Route::get('work-schedule', WorkScheduleController::class);
        Route::get('announcements', [NotificationController::class, 'announcements']);
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::patch('notifications/read-all', [NotificationController::class, 'readAll']);
        Route::get('notifications/{notification}', [NotificationController::class, 'show'])->whereNumber('notification');
        Route::patch('notifications/{notification}/read', [NotificationController::class, 'read'])->whereNumber('notification');
        Route::post('push-devices', [PushDeviceController::class, 'store']);
        Route::delete('push-devices', [PushDeviceController::class, 'destroy']);
        Route::get('attendances', [AttendanceController::class, 'index']);
        Route::post('attendances/check-in', [AttendanceController::class, 'checkIn'])->middleware('throttle:10,1');
        Route::post('attendances/check-out', [AttendanceController::class, 'checkOut'])->middleware('throttle:10,1');
        Route::get('attendances/{attendance}/photo/{kind}', [AttendanceController::class, 'photo'])->whereIn('kind', ['in', 'out']);
        Route::get('leave-requests', [LeaveRequestController::class, 'index']);
        Route::post('leave-requests', [LeaveRequestController::class, 'store']);
        Route::delete('leave-requests/{leaveRequest}', [LeaveRequestController::class, 'destroy']);
        Route::get('leave-reviews', [LeaveRequestController::class, 'reviews'])->middleware('role:admin|manager');
        Route::patch('leave-reviews/{leaveRequest}', [LeaveRequestController::class, 'review'])->middleware('role:admin|manager');
    });
});
