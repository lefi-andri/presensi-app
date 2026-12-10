<?php

use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:00:00', 'Asia/Jakarta'));
    config(['attendance.work_days' => [1, 2, 3, 4, 5], 'attendance.holidays' => ['2026-12-10']]);
    $this->employee = User::factory()->create()->assignRole('employee');
});

function requestBody(array $overrides = []): array
{
    return [...['type' => 'Cuti tahunan', 'date' => '2026-12-09', 'reason' => 'Keperluan keluarga penting'], ...$overrides];
}

it('requires authentication for requests and the office schedule', function () {
    $this->get('/pengajuan')->assertRedirect('/login');
    $this->post('/pengajuan', requestBody())->assertRedirect('/login');
    $this->get('/jadwal-kerja')->assertRedirect('/login');
    $this->getJson('/api/v1/work-schedule')->assertUnauthorized();
});

it('provides the requests menu to each role with the correct review access', function (string $role) {
    $user = User::factory()->create()->assignRole($role);
    $this->actingAs($user)->get('/pengajuan')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('Requests')->has('types', 6)->where('today', '2026-12-08')
        ->where('canReview', $role !== 'employee')->where('requests.total', 0));
})->with(['employee', 'manager', 'admin']);

it('submits each category from web and makes it visible to the mobile API', function (string $type) {
    $this->actingAs($this->employee)->post('/pengajuan', requestBody([
        'type' => $type, 'user_id' => 999999, 'status' => 'approved', 'reviewer_id' => $this->employee->id,
    ]))->assertRedirect(route('requests.index'))->assertSessionHasNoErrors();
    $leave = LeaveRequest::sole();
    expect($leave->user_id)->toBe($this->employee->id)->and($leave->status)->toBe('pending')->and($leave->reviewer_id)->toBeNull();
    $this->getJson('/api/v1/leave-requests')->assertOk()->assertJsonPath('data.0.type', $type)->assertJsonPath('data.0.status', 'pending');
})->with(LeaveRequest::TYPES);

it('shows mobile submissions on web and never lists another employee history', function () {
    $other = User::factory()->create();
    LeaveRequest::create([...requestBody(), 'user_id' => $other->id]);
    $this->actingAs($this->employee)->postJson('/api/v1/leave-requests', requestBody(['type' => 'Dinas luar']))->assertCreated();
    $this->get('/pengajuan')->assertInertia(fn (Assert $page) => $page->where('requests.total', 1)->where('requests.data.0.type', 'Dinas luar')->where('reviews', null));
    $this->get('/pengajuan?type=Izin+sakit&status=pending')->assertInertia(fn (Assert $page) => $page->where('requests.total', 0));
});

it('validates dates and reasons on web before saving', function (array $overrides, string $field) {
    $this->actingAs($this->employee)->from('/pengajuan')->post('/pengajuan', requestBody($overrides))
        ->assertRedirect('/pengajuan')->assertSessionHasErrors($field);
    expect(LeaveRequest::count())->toBe(0);
})->with([
    [['date' => '2026-12-07'], 'date'],
    [['date' => '2026-02-30'], 'date'],
    [['date' => '2026-12-12'], 'request'],
    [['date' => '2026-12-10'], 'request'],
    [['type' => 'not-valid'], 'type'],
    [['reason' => '          a          '], 'reason'],
]);

it('returns readable web conflicts and allows only owners to cancel pending requests', function () {
    $this->actingAs($this->employee)->post('/pengajuan', requestBody())->assertSessionHasNoErrors();
    $leave = LeaveRequest::sole();
    $this->from('/pengajuan')->post('/pengajuan', requestBody())->assertSessionHasErrors('request');
    expect(LeaveRequest::count())->toBe(1);
    $this->actingAs(User::factory()->create())->delete('/pengajuan/'.$leave->id)->assertForbidden();
    $this->actingAs($this->employee)->delete('/pengajuan/'.$leave->id)->assertRedirect(route('requests.index'));
    expect($leave->fresh()->status)->toBe('cancelled');
    $this->from('/pengajuan')->delete('/pengajuan/'.$leave->id)->assertSessionHasErrors('request');
});

it('restricts decisions to reviewers and exposes web decisions to mobile', function () {
    $this->actingAs($this->employee)->post('/pengajuan', requestBody());
    $leave = LeaveRequest::sole();
    $url = '/pengajuan/'.$leave->id.'/review';
    $this->patch($url, ['status' => 'approved'])->assertForbidden();
    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager)->get('/pengajuan')->assertInertia(fn (Assert $page) => $page->where('reviews.total', 1)->where('reviews.data.0.user.id', $this->employee->id));
    $this->patch($url, ['status' => 'approved', 'review_note' => 'Sudah dikonfirmasi'])->assertRedirect(route('requests.index'));
    expect($leave->fresh()->status)->toBe('approved')->and($leave->fresh()->reviewer_id)->toBe($manager->id);
    $this->from('/pengajuan')->patch($url, ['status' => 'rejected'])->assertSessionHasErrors('request');
    $this->actingAs($this->employee)->getJson('/api/v1/leave-requests')->assertJsonPath('data.0.reviewer.name', $manager->name)->assertJsonPath('data.0.reviewNote', 'Sudah dikonfirmasi');
});

it('never permits self approval or approval over existing attendance', function () {
    $this->employee->assignRole('manager');
    $leave = LeaveRequest::create([...requestBody(), 'user_id' => $this->employee->id]);
    $this->actingAs($this->employee)->patch('/pengajuan/'.$leave->id.'/review', ['status' => 'approved'])->assertForbidden();
    Attendance::create([
        'user_id' => $this->employee->id, 'date' => '2026-12-09', 'check_in_at' => '2026-12-09 01:00:00',
        'late' => false, 'scheduled_start' => '08:00', 'scheduled_end' => '17:00',
    ]);
    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager)->from('/pengajuan')->patch('/pengajuan/'.$leave->id.'/review', ['status' => 'approved'])->assertSessionHasErrors('request');
    expect($leave->fresh()->status)->toBe('pending');
});

it('shows office workdays holidays and only the current user approved requests on both calendars', function () {
    LeaveRequest::create([...requestBody(), 'user_id' => $this->employee->id, 'status' => 'approved']);
    LeaveRequest::create([...requestBody(['date' => '2026-12-11', 'type' => 'Dinas luar']), 'user_id' => User::factory()->create()->id, 'status' => 'approved']);
    $this->actingAs($this->employee)->get('/jadwal-kerja?month=2026-12')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('WorkSchedule')->where('schedule.month', '2026-12')->has('schedule.days', 31)
        ->where('schedule.days.8.requestType', 'Cuti tahunan')->where('schedule.days.9.isWorkDay', false)
        ->where('schedule.days.10.requestType', null)->where('schedule.days.11.isWorkDay', false));
    $this->getJson('/api/v1/work-schedule?month=2026-12')->assertOk()->assertJsonPath('data.days.8.requestType', 'Cuti tahunan')->assertJsonCount(31, 'data.days');
    $this->getJson('/api/v1/work-schedule?month=2028-02')->assertOk()->assertJsonCount(29, 'data.days');
    $this->getJson('/api/v1/work-schedule?month=2026-13')->assertUnprocessable();
});
