<?php

use App\Http\Controllers\AccessControlController;
use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\AnnouncementController;
use App\Http\Controllers\AttendanceReportController;
use App\Http\Controllers\LeaveRequestController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\WorkScheduleController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/pengajuan', [LeaveRequestController::class, 'index'])->name('requests.index');
    Route::post('/pengajuan', [LeaveRequestController::class, 'store'])->name('requests.store');
    Route::delete('/pengajuan/{leaveRequest}', [LeaveRequestController::class, 'destroy'])->name('requests.destroy');
    Route::patch('/pengajuan/{leaveRequest}/review', [LeaveRequestController::class, 'review'])->middleware('role:admin|manager')->name('requests.review');
    Route::get('/jadwal-kerja', WorkScheduleController::class)->name('work-schedule.index');
});

Route::middleware(['auth', 'verified'])->prefix('admin')->name('admin.')->group(function () {
    Route::middleware('role:admin')->group(function () {
        Route::post('/users', [AccessControlController::class, 'storeUser'])->middleware('can:users.manage')->name('users.store');
        Route::patch('/users/{user}/registration', [AccessControlController::class, 'reviewRegistration'])->middleware('can:users.manage')->name('users.registration.review');
        Route::resource('announcements', AnnouncementController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::get('/attendances', AttendanceReportController::class)->name('attendances.index');
        Route::get('/attendances/{attendance}/photo/{kind}', [AttendanceReportController::class, 'photo'])->whereIn('kind', ['in', 'out'])->name('attendances.photo');
        Route::get('/settings', [SettingsController::class, 'edit'])->name('settings.edit');
        Route::put('/settings', [SettingsController::class, 'update'])->name('settings.update');
    });
    Route::get('/users', [AccessControlController::class, 'users'])->middleware('can:users.manage')->name('users.index');
    Route::put('/users/{user}/roles', [AccessControlController::class, 'updateUserRoles'])->middleware('can:users.manage')->name('users.roles.update');
    Route::get('/roles', [AccessControlController::class, 'roles'])->middleware('can:roles.manage')->name('roles.index');
    Route::put('/roles/{role}/permissions', [AccessControlController::class, 'updateRolePermissions'])->middleware('can:roles.manage')->name('roles.permissions.update');
    Route::get('/activity-logs', ActivityLogController::class)->middleware('can:activity.view')->name('activity-logs.index');
});
