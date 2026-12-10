<?php

use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:00:00', 'Asia/Jakarta'));
    config(['attendance.latitude' => -6.2, 'attendance.longitude' => 106.8]);
    Storage::fake('local');
    $this->employee = User::factory()->create(['created_at' => now()->subMonth()])->assignRole('employee');
    $this->token = $this->employee->createToken('phone')->plainTextToken;
});

function remoteEvidence(array $overrides = []): array
{
    return [
        'work_mode' => 'wfh', 'latitude' => -7, 'longitude' => 107, 'accuracy' => 10,
        'captured_at' => now()->toIso8601String(), 'mocked' => false,
        'selfie' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
        ...$overrides,
    ];
}

function remoteRequest(User $user, array $overrides = []): LeaveRequest
{
    return LeaveRequest::create([
        'user_id' => $user->id, 'type' => 'Work from home', 'date' => '2026-12-08',
        'reason' => 'Bekerja dari rumah menyelesaikan laporan.', 'status' => 'approved',
        ...$overrides,
    ]);
}

it('requires a separate approved request before each remote workday', function (string $type, string $mode) {
    $this->withToken($this->token)->postJson('/api/v1/leave-requests', [
        'type' => $type, 'date' => '2026-12-08', 'reason' => 'Bekerja dari rumah menyelesaikan laporan.', 'status' => 'approved',
    ])->assertCreated()->assertJsonPath('data.status', 'pending');
    $leave = LeaveRequest::sole();
    $this->post('/api/v1/attendances/check-in', remoteEvidence(['work_mode' => $mode]))
        ->assertUnprocessable()->assertJsonValidationErrors('work_mode');
    $this->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'approved'])->assertForbidden();

    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager)->patch('/pengajuan/'.$leave->id.'/review', ['status' => 'approved'])->assertRedirect();
    $this->app['auth']->forgetGuards();
    $this->withToken($this->token)->getJson('/api/v1/dashboard')->assertOk()
        ->assertJsonPath('data.availableWorkModes', ['wfo', $mode])
        ->assertJsonPath('data.todayWorkApproval.id', (string) $leave->id)
        ->assertJsonPath('data.stats.leave', 0);
    $this->post('/api/v1/attendances/check-in', remoteEvidence(['work_mode' => $mode]))
        ->assertCreated()->assertJsonPath('data.workMode', $mode)->assertJsonPath('data.workRequestId', $leave->id);
    $attendance = Attendance::sole();
    expect($attendance->work_mode)->toBe($mode)->and($attendance->check_in_distance)->toBeGreaterThan(100);
    Storage::disk('local')->assertExists($attendance->check_in_photo);
    $this->getJson('/api/v1/dashboard')->assertOk()->assertJsonPath('data.stats.present', 1)->assertJsonPath('data.stats.leave', 0);
    $this->getJson('/api/v1/attendances')->assertOk()->assertJsonPath('data.0.workMode', $mode);

    $this->travelTo(CarbonImmutable::parse('2026-12-08 17:00:00', 'Asia/Jakarta'));
    $this->post('/api/v1/attendances/check-out', remoteEvidence(['work_mode' => 'wfo']))
        ->assertUnprocessable()->assertJsonValidationErrors('work_mode');
    $this->post('/api/v1/attendances/check-out', remoteEvidence(['work_mode' => $mode]))
        ->assertOk()->assertJsonPath('data.workMode', $mode)->assertJsonPath('data.checkOut', '17:00');
    expect(Storage::disk('local')->allFiles())->toHaveCount(2);

    $this->travelTo(CarbonImmutable::parse('2026-12-09 08:00:00', 'Asia/Jakarta'));
    $this->getJson('/api/v1/dashboard')->assertOk()->assertJsonPath('data.availableWorkModes', ['wfo']);
    $this->post('/api/v1/attendances/check-in', remoteEvidence(['work_mode' => $mode]))
        ->assertUnprocessable()->assertJsonValidationErrors('work_mode');
})->with(['WFH' => ['Work from home', 'wfh'], 'WFA' => ['Work from anywhere', 'wfa']]);

it('never authorizes remote attendance using a mismatched or unapproved request', function (string $case) {
    $overrides = match ($case) {
        'other user' => ['user_id' => User::factory()->create()->id],
        'other date' => ['date' => '2026-12-09'],
        'other mode' => ['type' => 'Work from anywhere'],
        default => ['status' => $case],
    };
    remoteRequest($this->employee, $overrides);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', remoteEvidence())
        ->assertUnprocessable()->assertJsonValidationErrors('work_mode');
    expect(Attendance::count())->toBe(0)->and(Storage::disk('local')->allFiles())->toBeEmpty();
})->with(['pending', 'rejected', 'cancelled', 'other user', 'other date', 'other mode']);

it('still requires valid gps and a selfie for approved remote work', function (array $overrides, string $field) {
    remoteRequest($this->employee);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', remoteEvidence($overrides))
        ->assertUnprocessable()->assertJsonValidationErrors($field);
    expect(Attendance::count())->toBe(0)->and(Storage::disk('local')->allFiles())->toBeEmpty();
})->with([
    [['selfie' => null], 'selfie'],
    [['latitude' => null], 'latitude'],
    [['accuracy' => 1000], 'accuracy'],
    [['mocked' => true], 'mocked'],
    [['captured_at' => '2026-12-07T00:00:00Z'], 'captured_at'],
    [['work_mode' => 'remote'], 'work_mode'],
]);

it('does not allow a WFO check out to bypass the radius by selecting remote work', function () {
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', remoteEvidence(['work_mode' => 'wfo', 'latitude' => -6.2, 'longitude' => 106.8]))
        ->assertCreated()->assertJsonPath('data.workMode', 'wfo')->assertJsonPath('data.workRequestId', null);
    $this->post('/api/v1/attendances/check-out', remoteEvidence())->assertUnprocessable()->assertJsonValidationErrors('work_mode');
    $this->post('/api/v1/attendances/check-out', remoteEvidence(['work_mode' => 'wfo']))->assertUnprocessable()->assertJsonValidationErrors('latitude');
    expect(Attendance::sole()->check_out_at)->toBeNull()->and(Storage::disk('local')->allFiles())->toHaveCount(1);
});

it('allows approved remote work without an office coordinate and keeps checkout compatible with older clients', function () {
    config(['attendance.latitude' => '', 'attendance.longitude' => '']);
    remoteRequest($this->employee);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', remoteEvidence())
        ->assertCreated()->assertJsonPath('data.workMode', 'wfh');
    expect(Attendance::sole()->check_in_distance)->toBeNull();
    $evidence = remoteEvidence();
    unset($evidence['work_mode']);
    $this->post('/api/v1/attendances/check-out', $evidence)->assertOk()->assertJsonPath('data.workMode', 'wfh');
    expect(Attendance::sole()->check_out_distance)->toBeNull();
});

it('does not count remote approvals without attendance as leave or present', function () {
    remoteRequest($this->employee, ['date' => '2026-12-07']);
    $this->withToken($this->token)->getJson('/api/v1/dashboard')->assertOk()
        ->assertJsonPath('data.stats.leave', 0)->assertJsonPath('data.stats.present', 0)->assertJsonPath('data.stats.absent', 5);
});

it('preserves office attendance as an option on a day with remote approval', function () {
    remoteRequest($this->employee);
    $evidence = remoteEvidence(['latitude' => -6.2, 'longitude' => 106.8]);
    unset($evidence['work_mode']);
    $this->withToken($this->token)->post('/api/v1/attendances/check-in', $evidence)
        ->assertCreated()->assertJsonPath('data.workMode', 'wfo')->assertJsonPath('data.workRequestId', null);
});

it('prevents remote work from approving itself or overlapping an active request', function () {
    $leave = remoteRequest($this->employee, ['status' => 'pending']);
    $this->employee->assignRole('manager');
    $this->withToken($this->token)->patchJson('/api/v1/leave-reviews/'.$leave->id, ['status' => 'approved'])->assertForbidden();
    $this->postJson('/api/v1/leave-requests', [
        'type' => 'Cuti tahunan', 'date' => '2026-12-08', 'reason' => 'Keperluan keluarga di rumah.',
    ])->assertConflict();
    expect($leave->fresh()->status)->toBe('pending');
});
