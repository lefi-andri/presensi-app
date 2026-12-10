<?php

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;

beforeEach(function () {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create()->assignRole('admin');
    $this->applicant = User::factory()->unverified()->create()->assignRole('employee');
    $this->applicant->forceFill(['registration_source' => 'self', 'registration_status' => 'pending'])->save();
});

it('keeps public signups pending and ignores attempts to self verify or choose a privileged role', function () {
    $this->post('/register', [
        'name' => 'Pendaftar Baru', 'email' => 'pending@example.com', 'password' => 'password', 'password_confirmation' => 'password',
        'registration_source' => 'admin', 'registration_status' => 'approved', 'registration_reviewed_by' => $this->admin->id,
        'email_verified_at' => now(), 'roles' => ['admin'],
    ])->assertRedirect('/login')->assertSessionHas('status');
    $this->assertGuest();
    $user = User::where('email', 'pending@example.com')->sole();
    expect($user->registration_status)->toBe('pending')->and($user->registration_source)->toBe('self')
        ->and($user->registration_reviewed_by)->toBeNull()->and($user->email_verified_at)->toBeNull()
        ->and($user->getRoleNames()->all())->toBe(['employee']);
});

it('blocks pending and rejected accounts from both web login and mobile token creation', function (string $status) {
    $this->applicant->forceFill(['registration_status' => $status])->save();
    $this->post('/login', ['email' => $this->applicant->email, 'password' => 'password', 'remember' => true])->assertSessionHasErrors('email');
    $this->assertGuest();
    $this->postJson('/api/v1/auth/login', ['email' => $this->applicant->email, 'password' => 'password', 'device_name' => 'phone'])
        ->assertForbidden()->assertJsonPath('code', 'account_not_approved');
    expect($this->applicant->tokens()->count())->toBe(0);
    expect(Activity::where('log_name', 'authentication')->whereIn('event', ['login', 'mobile_login'])->count())->toBe(0);
    $this->postJson('/api/v1/auth/login', ['email' => $this->applicant->email, 'password' => 'incorrect', 'device_name' => 'phone'])
        ->assertUnprocessable()->assertJsonValidationErrors('email');
})->with(['pending', 'rejected']);

it('enforces approval for existing sessions and bearer tokens on protected routes', function (string $path) {
    if (str_starts_with($path, '/api/')) {
        $token = $this->applicant->createToken('stale-session')->plainTextToken;
        $this->withToken($token)->getJson($path)->assertForbidden()->assertJsonPath('code', 'account_not_approved');
    } else {
        $this->actingAs($this->applicant)->get($path)->assertRedirect('/login')->assertSessionHas('status');
        $this->assertGuest();
    }
})->with(['/dashboard', '/profile', '/pengajuan', '/api/v1/dashboard', '/api/v1/me', '/api/v1/attendances']);

it('lets an admin validate activate and audit a signup without claiming email ownership verification', function () {
    $this->actingAs($this->admin)->patch(route('admin.users.registration.review', $this->applicant), [
        'status' => 'approved', 'data_checked' => true, 'review_note' => 'Data karyawan sesuai catatan HR.',
    ])->assertRedirect()->assertSessionHasNoErrors();
    $user = $this->applicant->fresh();
    expect($user->isApproved())->toBeTrue()->and($user->registration_reviewed_by)->toBe($this->admin->id)
        ->and($user->registration_reviewed_at)->not->toBeNull()->and($user->email_verified_at)->toBeNull();
    $event = Activity::where('event', 'registration_approved')->sole();
    expect($event->causer_id)->toBe($this->admin->id)->and($event->subject_id)->toBe($user->id);
    $this->post('/logout');
    $this->post('/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect('/dashboard');
    $this->assertAuthenticatedAs($user);
    $this->post('/logout');
    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password', 'device_name' => 'phone'])
        ->assertOk()->assertJsonStructure(['token', 'user']);
});

it('requires the admin to confirm data validation before approval and provide a reason for rejection', function (array $body, string $field) {
    $this->actingAs($this->admin)->patch(route('admin.users.registration.review', $this->applicant), $body)->assertSessionHasErrors($field);
    expect($this->applicant->fresh()->registration_status)->toBe('pending');
})->with([
    [['status' => 'approved'], 'data_checked'],
    [['status' => 'approved', 'data_checked' => false], 'data_checked'],
    [['status' => 'rejected', 'review_note' => '   '], 'review_note'],
    [['status' => 'invalid'], 'status'],
    [['status' => 'approved', 'data_checked' => true, 'review_note' => str_repeat('a', 501)], 'review_note'],
]);

it('rejects a signup and prevents a repeated or contradictory decision', function () {
    $this->actingAs($this->admin)->patch(route('admin.users.registration.review', $this->applicant), ['status' => 'rejected', 'review_note' => 'Nama belum sesuai data karyawan.'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $user = $this->applicant->fresh();
    expect($user->registration_status)->toBe('rejected')->and($user->registration_review_note)->toBe('Nama belum sesuai data karyawan.');
    $this->patch(route('admin.users.registration.review', $this->applicant), ['status' => 'approved', 'data_checked' => true])
        ->assertSessionHasErrors('registration');
    expect($this->applicant->fresh()->registration_status)->toBe('rejected')->and(Activity::where('event', 'registration_rejected')->count())->toBe(1);
});

it('restricts reviewing registrations to administrators even when other roles have user management permission', function (string $role) {
    $actor = User::factory()->create()->assignRole($role)->givePermissionTo('users.manage');
    $this->actingAs($actor)->patch(route('admin.users.registration.review', $this->applicant), ['status' => 'approved', 'data_checked' => true])->assertForbidden();
    expect($this->applicant->fresh()->registration_status)->toBe('pending');
})->with(['manager', 'employee']);

it('does not review existing or admin provisioned accounts and forbids self verification', function () {
    $this->actingAs($this->admin)->patch(route('admin.users.registration.review', $this->admin), ['status' => 'approved', 'data_checked' => true])->assertForbidden();
    $existing = User::factory()->create();
    $this->patch(route('admin.users.registration.review', $existing), ['status' => 'rejected', 'review_note' => 'Tidak boleh ditolak lewat alur ini.'])->assertForbidden();
    expect($existing->fresh()->isApproved())->toBeTrue();
});

it('shows pending registrations first and filters the paginated administration list', function () {
    User::factory()->create(['name' => 'AAAA existing']);
    $this->actingAs($this->admin)->get('/admin/users')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('pendingRegistrations', 1)->where('canReviewRegistration', true)
        ->where('users.data.0.id', $this->applicant->id)->where('users.data.0.registration_status', 'pending'));
    $this->get('/admin/users?registration_status=pending')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('registrationFilter', 'pending')->where('users.total', 1));
    $this->get('/admin/users?registration_status=invalid')->assertSessionHasErrors('registration_status');
});
