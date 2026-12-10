<?php

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create()->assignRole('admin');
});

function newAdminUserData(array $overrides = []): array
{
    return [...[
        'name' => 'Pegawai Baru', 'email' => 'new-employee@example.com',
        'password' => 'initial-password-123', 'password_confirmation' => 'initial-password-123', 'role' => 'employee',
    ], ...$overrides];
}

it('lets an administrator create a user with a selected role without changing their own session', function (string $role) {
    $this->actingAs($this->admin)->post(route('admin.users.store'), newAdminUserData(['role' => $role, 'email' => ' NEW-EMPLOYEE@EXAMPLE.COM ', 'name' => ' Pegawai Baru ']))
        ->assertRedirect(route('admin.users.index'))->assertSessionHasNoErrors();
    $user = User::where('email', 'new-employee@example.com')->sole();
    expect($user->name)->toBe('Pegawai Baru')->and($user->hasRole($role))->toBeTrue()
        ->and(Hash::check('initial-password-123', $user->password))->toBeTrue();
    $this->assertAuthenticatedAs($this->admin);
    $event = Activity::where('event', 'user_created_by_admin')->sole();
    expect($event->causer_id)->toBe($this->admin->id)->and($event->subject_id)->toBe($user->id)
        ->and($event->properties['roles'])->toBe([$role]);
    expect(Activity::all()->toJson())->not->toContain('initial-password-123', 'password_confirmation');
    $this->get('/admin/users')->assertInertia(fn (Assert $page) => $page->where('canCreateUser', true)->where('users.total', 2));
})->with(['employee', 'manager', 'admin']);

it('blocks user creation by guests and users who are not administrators', function () {
    $this->post(route('admin.users.store'), newAdminUserData())->assertRedirect('/login');
    $employee = User::factory()->create()->assignRole('employee');
    $this->actingAs($employee)->post(route('admin.users.store'), newAdminUserData())->assertForbidden();
    $manager = User::factory()->create()->assignRole('manager');
    $manager->givePermissionTo('users.manage');
    $this->actingAs($manager)->get('/admin/users')->assertInertia(fn (Assert $page) => $page->where('canCreateUser', false));
    $this->post(route('admin.users.store'), newAdminUserData())->assertForbidden();
    expect(User::where('email', 'new-employee@example.com')->exists())->toBeFalse();
});

it('validates new user details before creating any records', function (array $overrides, string $field) {
    $this->actingAs($this->admin)->post(route('admin.users.store'), newAdminUserData($overrides))->assertSessionHasErrors($field);
    expect(User::count())->toBe(1)->and(Activity::where('event', 'user_created_by_admin')->count())->toBe(0);
})->with([
    [['name' => '   '], 'name'],
    [['email' => 'invalid'], 'email'],
    [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
    [['password_confirmation' => 'wrong'], 'password'],
    [['role' => 'unknown'], 'role'],
    [['role' => ['admin']], 'role'],
]);

it('rejects existing email addresses after normalization and roles from another guard', function () {
    Role::create(['name' => 'api-only', 'guard_name' => 'api']);
    $this->actingAs($this->admin)->post(route('admin.users.store'), newAdminUserData(['email' => strtoupper($this->admin->email)]))->assertSessionHasErrors('email');
    $this->post(route('admin.users.store'), newAdminUserData(['role' => 'api-only']))->assertSessionHasErrors('role');
    expect(User::count())->toBe(1);
});

it('allows a newly created employee to sign in through the mobile API', function () {
    $this->actingAs($this->admin)->post(route('admin.users.store'), newAdminUserData())->assertSessionHasNoErrors();
    $this->app['auth']->forgetGuards();
    $this->postJson('/api/v1/auth/login', ['email' => 'new-employee@example.com', 'password' => 'initial-password-123', 'device_name' => 'test-phone'])
        ->assertOk()->assertJsonPath('user.roles.0', 'employee')->assertJsonMissingPath('user.password');
});
