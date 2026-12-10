<?php

use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:12:00', 'Asia/Jakarta'));
    config(['attendance.latitude' => -6.2, 'attendance.longitude' => 106.8]);
    Storage::fake('local');
    $this->employee = User::factory()->create()->assignRole('employee');
    $this->token = $this->employee->createToken('test')->plainTextToken;
});

function mobileEvidence(array $overrides = []): array
{
    return [...[
        'latitude' => -6.2, 'longitude' => 106.8, 'accuracy' => 10,
        'captured_at' => now()->toIso8601String(), 'mocked' => false,
        'selfie' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
    ], ...$overrides];
}

it('requires a valid bearer token and always returns json for api errors', function () {
    $this->get('/api/v1/me')->assertUnauthorized()->assertJsonStructure(['message']);
    $this->withToken('invalid')->getJson('/api/v1/dashboard')->assertUnauthorized();
});

it('logs in with a real password and revokes only the current token on logout', function () {
    $this->postJson('/api/v1/auth/login', ['email' => $this->employee->email, 'password' => 'incorrect', 'device_name' => 'phone'])->assertUnprocessable();
    $result = $this->postJson('/api/v1/auth/login', ['email' => $this->employee->email, 'password' => 'password', 'device_name' => 'phone'])
        ->assertOk()->assertJsonPath('user.roles.0', 'employee')->assertJsonMissingPath('user.password');
    $token = $result->json('token');
    $this->withToken($token)->getJson('/api/v1/me')->assertOk();
    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    $this->withToken($this->token)->getJson('/api/v1/me')->assertOk();
});

it('rejects expired tokens', function () {
    $expired = $this->employee->createToken('expired', ['*'], now()->subMinute())->plainTextToken;
    $this->withToken($expired)->getJson('/api/v1/me')->assertUnauthorized();
});

it('records check in and out using server time with private selfie evidence', function () {
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence(['date' => '2000-01-01', 'late' => false, 'user_id' => 999]))
        ->assertCreated()->assertJsonPath('data.checkIn', '08:12')->assertJsonPath('data.date', '2026-12-08')->assertJsonPath('data.late', true);
    $attendance = Attendance::sole();
    expect($attendance->user_id)->toBe($this->employee->id);
    Storage::disk('local')->assertExists($attendance->check_in_photo);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertConflict();
    $this->travelTo(CarbonImmutable::parse('2026-12-08 17:05:00', 'Asia/Jakarta'));
    $this->withToken($this->token)->post('/api/v1/attendances/check-out', mobileEvidence())->assertOk()->assertJsonPath('data.checkOut', '17:05');
    $this->withToken($this->token)->post('/api/v1/attendances/check-out', mobileEvidence())->assertConflict();
    expect(Attendance::count())->toBe(1)->and(Storage::disk('local')->allFiles())->toHaveCount(2);
});

it('requires fresh accurate gps inside the configured radius and a real image', function (array $overrides, string $field) {
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence($overrides))->assertUnprocessable()->assertJsonValidationErrors($field);
    expect(Attendance::count())->toBe(0)->and(Storage::disk('local')->allFiles())->toBeEmpty();
})->with([
    [['latitude' => -7], 'latitude'],
    [['accuracy' => 1000], 'accuracy'],
    [['mocked' => true], 'mocked'],
    [['captured_at' => '2026-12-07T00:00:00Z'], 'captured_at'],
    [['selfie' => null], 'selfie'],
    [['latitude' => null], 'latitude'],
]);

it('fails closed when office coordinates are missing', function () {
    config(['attendance.latitude' => '', 'attendance.longitude' => '']);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertStatus(503);
    expect(Attendance::count())->toBe(0);
});

it('prevents checkout without check in and check in on a nonworking day', function () {
    $this->withToken($this->token)->post('/api/v1/attendances/check-out', mobileEvidence())->assertConflict();
    $this->travelTo(CarbonImmutable::parse('2026-12-12 08:00', 'Asia/Jakarta'));
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertUnprocessable();
});

it('isolates history and photos between employees', function () {
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertCreated();
    $attendance = Attendance::sole();
    $other = User::factory()->create();
    $this->app['auth']->forgetGuards();
    $this->withToken($other->createToken('other')->plainTextToken)->getJson('/api/v1/attendances')->assertOk()->assertJsonCount(0, 'data');
    $this->get('/api/v1/attendances/'.$attendance->id.'/photo/in')->assertForbidden();
    $this->app['auth']->forgetGuards();
    $this->withToken($this->token)->get('/api/v1/attendances/'.$attendance->id.'/photo/in')->assertOk()->assertHeader('Cache-Control', 'no-store, private');
});

it('stores pending leave, prevents duplicates and restricts reviews', function () {
    $body = ['type' => 'Cuti tahunan', 'date' => '2026-12-09', 'reason' => 'Keperluan keluarga di rumah', 'status' => 'approved', 'user_id' => 999];
    $this->withToken($this->token)->postJson('/api/v1/leave-requests', $body)->assertCreated()->assertJsonPath('data.status', 'pending');
    $leave = LeaveRequest::sole();
    expect($leave->user_id)->toBe($this->employee->id);
    $this->postJson('/api/v1/leave-requests', $body)->assertConflict();
    $this->getJson('/api/v1/leave-reviews')->assertForbidden();
    $this->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'approved'])->assertForbidden();
    $manager = User::factory()->create()->assignRole('manager');
    $this->app['auth']->forgetGuards();
    $this->withToken($manager->createToken('manager')->plainTextToken)->getJson('/api/v1/leave-reviews')->assertOk()->assertJsonPath('data.0.user.id', $this->employee->id);
    $this->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'approved', 'review_note' => 'Disetujui'])->assertOk()->assertJsonPath('data.status', 'approved');
    $this->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'rejected'])->assertConflict();
    $this->app['auth']->forgetGuards();
    $this->travelTo(CarbonImmutable::parse('2026-12-09 08:00', 'Asia/Jakarta'));
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertConflict();
});

it('prevents reviewing your own leave and cancelling another employee leave', function () {
    $leave = LeaveRequest::create(['user_id' => $this->employee->id, 'type' => 'Izin sakit', 'date' => '2026-12-09', 'reason' => 'Perlu istirahat karena sakit']);
    $this->employee->assignRole('manager');
    $this->withToken($this->token)->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'approved'])->assertForbidden();
    $other = User::factory()->create();
    $this->app['auth']->forgetGuards();
    $this->withToken($other->createToken('other')->plainTextToken)->deleteJson('/api/v1/leave-requests/'.$leave->id)->assertForbidden();
    $this->app['auth']->forgetGuards();
    $this->withToken($this->token)->deleteJson('/api/v1/leave-requests/'.$leave->id)->assertNoContent();
    expect($leave->fresh()->status)->toBe('cancelled');
});

it('validates leave dates, reasons and workdays', function (array $overrides) {
    $this->withToken($this->token)->postJson('/api/v1/leave-requests', [...['date' => '2026-12-09', 'type' => 'Izin pribadi', 'reason' => 'Keperluan keluarga penting'], ...$overrides])->assertUnprocessable();
})->with([[['date' => '2026-12-07']], [['date' => '2026-12-12']], [['date' => '2026-02-30']], [['type' => 'unknown']], [['reason' => 'short']]]);

it('returns server dashboard statistics and configured office settings', function () {
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', mobileEvidence())->assertCreated();
    $this->getJson('/api/v1/dashboard')->assertOk()->assertJsonPath('data.today', '2026-12-08')->assertJsonPath('data.stats.present', 1)->assertJsonPath('data.stats.late', 1)->assertJsonPath('data.stats.onTimeRate', 0)->assertJsonPath('data.settings.radiusMeters', 100)->assertJsonCount(1, 'data.recentRecords');
});

it('updates only profile name and changes password after checking the current password', function () {
    $this->withToken($this->token)->patchJson('/api/v1/me', ['name' => 'Nama Baru', 'roles' => ['admin']])->assertOk()->assertJsonPath('data.name', 'Nama Baru')->assertJsonPath('data.roles.0', 'employee');
    $body = ['current_password' => 'wrong', 'password' => 'new-password', 'password_confirmation' => 'new-password'];
    $this->putJson('/api/v1/me/password', $body)->assertUnprocessable();
    $this->putJson('/api/v1/me/password', [...$body, 'current_password' => 'password'])->assertOk();
    expect(Hash::check('new-password', $this->employee->fresh()->password))->toBeTrue();
});
