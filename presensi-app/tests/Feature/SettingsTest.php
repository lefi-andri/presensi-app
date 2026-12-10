<?php

use App\Models\Attendance;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AttendanceSettings;
use App\Services\WorkSchedule;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create()->assignRole('admin');
    config(['attendance.latitude' => null, 'attendance.longitude' => null]);
});

function attendanceSettingsPayload(array $overrides = []): array
{
    return [...[
        'company' => 'Perusahaan Pengujian',
        'office' => 'Kantor Jakarta',
        'latitude' => -6.2,
        'longitude' => 106.8,
        'radius_meters' => 200,
        'max_accuracy_meters' => 40,
        'start_time' => '09:00',
        'end_time' => '18:00',
        'work_days' => [1, 2, 3, 4, 5],
        'holidays' => ['2026-12-25'],
    ], ...$overrides];
}

it('requires authentication to view and update settings', function () {
    $this->get('/admin/settings')->assertRedirect('/login');
    $this->put('/admin/settings', attendanceSettingsPayload())->assertRedirect('/login');
    expect(SystemSetting::count())->toBe(0);
});

it('restricts settings to admins even when other roles can manage access', function (string $role) {
    $user = User::factory()->create()->assignRole($role);
    $user->givePermissionTo(['users.manage', 'roles.manage']);
    $this->actingAs($user)->get('/admin/settings')->assertForbidden();
    $this->put('/admin/settings', attendanceSettingsPayload())->assertForbidden();
    expect(SystemSetting::count())->toBe(0);
})->with(['manager', 'employee']);

it('shows defaults from configuration before settings have been saved', function () {
    $this->actingAs($this->admin)->get('/admin/settings')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Admin/Settings')
        ->where('settings.company', config('attendance.company'))
        ->where('settings.latitude', null)
        ->where('settings.radius_meters', config('attendance.radius_meters'))
        ->where('timezone', 'Asia/Jakarta'));
});

it('saves one settings record, records its actor and exposes the changes through the mobile api', function () {
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload())
        ->assertRedirect(route('admin.settings.edit'))->assertSessionHas('success');

    $stored = SystemSetting::findOrFail('attendance');
    expect((float) $stored->value['latitude'])->toBe(-6.2)
        ->and($stored->value['start_time'])->toBe('09:00');
    $activity = Activity::where('event', 'attendance_settings_updated')->sole();
    expect($activity->causer_id)->toBe($this->admin->id)
        ->and($activity->subject_id)->toBeNull()
        ->and($activity->subject_type)->toBeNull()
        ->and($activity->properties['setting_key'])->toBe($stored->getKey())
        ->and($activity->properties['old']['latitude'])->toBeNull()
        ->and($activity->properties['settings']['office'])->toBe('Kantor Jakarta');

    $this->getJson('/api/v1/dashboard')->assertOk()
        ->assertJsonPath('data.settings.company', 'Perusahaan Pengujian')
        ->assertJsonPath('data.settings.latitude', -6.2)
        ->assertJsonPath('data.settings.radiusMeters', 200)
        ->assertJsonPath('data.settings.maxAccuracyMeters', 40)
        ->assertJsonPath('data.settings.startTime', '09:00')
        ->assertJsonPath('data.settings.holidays.0', '2026-12-25')
        ->assertJsonPath('data.settings.locationConfigured', true);

    $this->put('/admin/settings', attendanceSettingsPayload(['office' => 'Kantor Baru']))->assertSessionHasNoErrors();
    expect(SystemSetting::count())->toBe(1)
        ->and(app(AttendanceSettings::class)->values()['office'])->toBe('Kantor Baru');
});

it('does not add an activity entry when normalized settings have not changed', function () {
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload());
    $this->put('/admin/settings', attendanceSettingsPayload(['work_days' => [5, 4, 3, 2, 1]]));
    expect(Activity::where('event', 'attendance_settings_updated')->count())->toBe(1);
});

it('rejects invalid settings without changing the saved values', function (array $changes, string $field) {
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload());
    $before = SystemSetting::find('attendance')->value;
    $this->put('/admin/settings', attendanceSettingsPayload($changes))->assertSessionHasErrors($field);
    expect(SystemSetting::find('attendance')->value)->toBe($before);
})->with([
    [['latitude' => 91], 'latitude'],
    [['longitude' => -181], 'longitude'],
    [['latitude' => null], 'latitude'],
    [['longitude' => null], 'longitude'],
    [['radius_meters' => 0], 'radius_meters'],
    [['max_accuracy_meters' => 0], 'max_accuracy_meters'],
    [['start_time' => '25:00'], 'start_time'],
    [['end_time' => '08:00'], 'end_time'],
    [['work_days' => []], 'work_days'],
    [['work_days' => [1, 1]], 'work_days.0'],
    [['work_days' => [8]], 'work_days.0'],
    [['holidays' => ['2026-02-30']], 'holidays.0'],
]);

it('allows clearing both coordinates and disables attendance location', function () {
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload(['latitude' => null, 'longitude' => null]))->assertSessionHasNoErrors();
    expect(app(WorkSchedule::class)->settings()['locationConfigured'])->toBeFalse();
});

it('uses saved workdays and holidays for scheduling', function () {
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload(['work_days' => [1, 2, 3, 4, 5, 6]]));
    $schedule = app(WorkSchedule::class);
    expect($schedule->isWorkDay(CarbonImmutable::parse('2026-12-12')))->toBeTrue()
        ->and($schedule->isWorkDay(CarbonImmutable::parse('2026-12-25')))->toBeFalse()
        ->and($schedule->isWorkDay(CarbonImmutable::parse('2026-12-13')))->toBeFalse();
});

it('uses saved coordinates accuracy and starting time to validate new attendance', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:12:00', 'Asia/Jakarta'));
    Storage::fake('local');
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload());

    $employee = User::factory()->create()->assignRole('employee');
    $this->app['auth']->forgetGuards();
    $token = $employee->createToken('settings-test')->plainTextToken;
    $evidence = [
        'latitude' => -6.2, 'longitude' => 106.8, 'accuracy' => 10,
        'captured_at' => now()->toIso8601String(), 'mocked' => false,
        'selfie' => UploadedFile::fake()->image('selfie.jpg', 300, 300),
    ];
    $this->withToken($token)->post('/api/v1/attendances/check-in', [...$evidence, 'accuracy' => 50])->assertUnprocessable();
    $this->post('/api/v1/attendances/check-in', [...$evidence, 'latitude' => -7])->assertUnprocessable();
    $this->post('/api/v1/attendances/check-in', $evidence)->assertCreated()->assertJsonPath('data.late', false);

    $record = Attendance::sole();
    expect($record->scheduled_start)->toBe('09:00')->and($record->scheduled_end)->toBe('18:00');
    $this->actingAs($this->admin)->put('/admin/settings', attendanceSettingsPayload(['start_time' => '07:00']));
    expect($record->fresh()->late)->toBeFalse()->and($record->fresh()->scheduled_start)->toBe('09:00');
});
