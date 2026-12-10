<?php

use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create()->assignRole('admin');
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:00:00', 'Asia/Jakarta'));
});

function reportAttendance(string $date, array $overrides = []): Attendance
{
    return Attendance::create([
        'user_id' => User::factory()->create()->id,
        'date' => $date,
        'check_in_at' => $date.'T01:00:00Z',
        'late' => false,
        'scheduled_start' => '08:00',
        'scheduled_end' => '17:00',
        ...$overrides,
    ]);
}

it('requires authentication for the report and its private photos', function () {
    $record = reportAttendance('2026-12-08');
    $this->get('/admin/attendances')->assertRedirect('/login');
    $this->get(route('admin.attendances.photo', [$record, 'in']))->assertRedirect('/login');
});

it('restricts attendance reports and photos to the admin role', function (string $role) {
    $record = reportAttendance('2026-12-08');
    $user = User::factory()->create()->assignRole($role);
    $user->givePermissionTo(['users.manage', 'activity.view']);
    $this->actingAs($user)->get('/admin/attendances')->assertForbidden();
    $this->get(route('admin.attendances.photo', [$record, 'in']))->assertForbidden();
})->with(['manager', 'employee']);

it('defaults to today in Jakarta even when the UTC date is different', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-08T18:00:00Z'));
    reportAttendance('2026-12-09');
    $this->actingAs($this->admin)->get('/admin/attendances')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Admin/Attendances')
        ->where('date', '2026-12-09')
        ->where('today', '2026-12-09')
        ->where('timezone', 'Asia/Jakarta')
        ->where('summary.total', 1));
});

it('shows only the selected date, monthly counts and accurate local times', function () {
    $first = reportAttendance('2026-12-08', [
        'check_in_at' => '2026-12-08T00:55:00Z',
        'check_out_at' => '2026-12-08T10:05:00Z',
        'check_in_distance' => 25,
        'check_in_photo' => 'private-selfie.jpg',
    ]);
    reportAttendance('2026-12-08', ['check_in_at' => '2026-12-08T01:12:00Z', 'late' => true]);
    reportAttendance('2026-12-07');
    reportAttendance('2026-11-30');

    $this->actingAs($this->admin)->get('/admin/attendances?date=2026-12-08')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Admin/Attendances')
        ->where('date', '2026-12-08')
        ->where('summary', ['total' => 2, 'late' => 1, 'checkedOut' => 1])
        ->has('calendar', 2)
        ->where('calendar.2026-12-07.total', 1)
        ->where('calendar.2026-12-08.total', 2)
        ->where('attendances.total', 2)
        ->has('attendances.data', 2)
        ->where('attendances.data.0.user.name', $first->user->name)
        ->where('attendances.data.0.checkIn', '07:55')
        ->where('attendances.data.0.checkOut', '17:05')
        ->where('attendances.data.0.checkInDistance', 25)
        ->where('attendances.data.0.checkInPhoto', route('admin.attendances.photo', [$first, 'in']))
        ->missing('attendances.data.0.check_in_photo')
        ->where('attendances.data.1.late', true)
        ->where('attendances.data.1.checkOut', null));
});

it('loads another month when a different date is selected', function () {
    reportAttendance('2026-12-08');
    reportAttendance('2027-01-05');
    $this->actingAs($this->admin)->get('/admin/attendances?date=2027-01-05')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('date', '2027-01-05')
        ->has('calendar', 1)
        ->where('calendar.2027-01-05.total', 1)
        ->where('attendances.total', 1));
});

it('shows an empty day without inventing missing attendance statuses', function () {
    $this->actingAs($this->admin)->get('/admin/attendances?date=2026-12-10')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('summary', ['total' => 0, 'late' => 0, 'checkedOut' => 0])
        ->where('attendances.total', 0)
        ->has('attendances.data', 0));
});

it('paginates the selected day while keeping totals for all its records', function () {
    for ($i = 0; $i < 21; $i++) {
        reportAttendance('2026-12-08', ['late' => $i === 20]);
    }
    $this->actingAs($this->admin)->get('/admin/attendances?date=2026-12-08&page=2')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('attendances.total', 21)
        ->where('attendances.current_page', 2)
        ->has('attendances.data', 1)
        ->where('summary.total', 21)
        ->where('summary.late', 1)
        ->where('calendar.2026-12-08.total', 21)
        ->where('attendances.prev_page_url', fn ($url) => str_contains($url, 'date=2026-12-08')));
});

it('validates dates and pagination before querying the report', function (string $query, string $field) {
    $this->actingAs($this->admin)->get('/admin/attendances?'.$query)->assertSessionHasErrors($field);
})->with([
    ['date=2026-02-30', 'date'],
    ['date=invalid', 'date'],
    ['date=1999-12-31', 'date'],
    ['date=2101-01-01', 'date'],
    ['page=0', 'page'],
    ['work_mode=remote', 'work_mode'],
]);

it('filters remote work in the report totals calendar and pagination', function () {
    $request = LeaveRequest::create([
        'user_id' => User::factory()->create()->id, 'type' => 'Work from home', 'date' => '2026-12-08',
        'reason' => 'Menyelesaikan laporan dari rumah.', 'status' => 'approved',
    ]);
    $record = reportAttendance('2026-12-08', ['work_mode' => 'wfh', 'work_request_id' => $request->id, 'user_id' => $request->user_id]);
    for ($i = 0; $i < 20; $i++) {
        reportAttendance('2026-12-08', ['work_mode' => 'wfh']);
    }
    reportAttendance('2026-12-08', ['work_mode' => 'wfa', 'late' => true]);
    reportAttendance('2026-12-07');
    $this->actingAs($this->admin)->get('/admin/attendances?date=2026-12-08&work_mode=wfh')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('workModeFilter', 'wfh')->where('summary.total', 21)->where('summary.late', 0)
        ->has('calendar', 1)->where('calendar.2026-12-08.total', 21)
        ->where('attendances.total', 21)->where('attendances.data.0.id', $record->id)
        ->where('attendances.data.0.workMode', 'wfh')->where('attendances.data.0.workRequestId', $request->id)
        ->where('attendances.data.0.workRequestReason', $request->reason)
        ->where('attendances.next_page_url', fn ($url) => str_contains($url, 'work_mode=wfh') && str_contains($url, 'date=2026-12-08')));
});

it('serves private selfie evidence only through authenticated admin routes', function () {
    Storage::fake('local');
    $photo = UploadedFile::fake()->image('selfie.jpg')->store('attendance', 'local');
    $record = reportAttendance('2026-12-08', ['check_in_photo' => $photo]);

    $this->actingAs($this->admin)->get(route('admin.attendances.photo', [$record, 'in']))
        ->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->get(route('admin.attendances.photo', [$record, 'out']))->assertNotFound();
    $this->get('/admin/attendances/'.$record->id.'/photo/invalid')->assertNotFound();
    Storage::disk('local')->delete($photo);
    $this->get(route('admin.attendances.photo', [$record, 'in']))->assertNotFound();
});
