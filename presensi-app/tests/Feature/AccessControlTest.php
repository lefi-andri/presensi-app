<?php

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

it('redirects guests from administrative pages', function (string $path) {
    $this->get($path)->assertRedirect('/login');
})->with(['/admin/users', '/admin/roles', '/admin/activity-logs']);

it('denies administrative pages to employees', function (string $path) {
    $user = User::factory()->create()->assignRole('employee');
    $this->actingAs($user)->get($path)->assertForbidden();
})->with(['/admin/users', '/admin/roles', '/admin/activity-logs']);

it('allows administrators to view administrative pages', function (string $path, string $component) {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->get($path)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component($component)
        ->where('auth.roles.0', 'admin')
        ->has('auth.permissions', 3));
})->with([
    ['/admin/users', 'Admin/Users'],
    ['/admin/roles', 'Admin/Roles'],
    ['/admin/activity-logs', 'Admin/ActivityLogs'],
]);

it('allows managers to read logs but not manage access', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager)->get('/admin/activity-logs')->assertOk();
    $this->get('/admin/users')->assertForbidden();
    $this->get('/admin/roles')->assertForbidden();
});

it('updates user roles and records the actor and previous roles', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $employee = User::factory()->create()->assignRole('employee');
    $this->actingAs($admin)->put(route('admin.users.roles.update', $employee), ['roles' => ['manager']])->assertRedirect();
    expect($employee->fresh()->getRoleNames()->all())->toBe(['manager']);
    $activity = Activity::where('event', 'roles_updated')->sole();
    expect($activity->causer_id)->toBe($admin->id)
        ->and($activity->subject_id)->toBe($employee->id)
        ->and($activity->properties['old'])->toBe(['employee'])
        ->and($activity->properties['roles'])->toBe(['manager']);
});

it('prevents role changes by unauthorized users', function () {
    $employee = User::factory()->create()->assignRole('employee');
    $target = User::factory()->create()->assignRole('employee');
    $this->actingAs($employee)->put(route('admin.users.roles.update', $target), ['roles' => ['admin']])->assertForbidden();
    expect($target->fresh()->hasRole('admin'))->toBeFalse();
    expect(Activity::where('event', 'roles_updated')->count())->toBe(0);
});

it('prevents an administrator from changing their own roles', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->put(route('admin.users.roles.update', $admin), ['roles' => []])->assertForbidden();
    expect($admin->fresh()->hasRole('admin'))->toBeTrue();
});

it('rejects unknown roles', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $user = User::factory()->create();
    $this->actingAs($admin)->put(route('admin.users.roles.update', $user), ['roles' => ['unknown']])->assertSessionHasErrors('roles.0');
});

it('updates role permissions and enforces the changed permissions immediately', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $manager = User::factory()->create()->assignRole('manager');
    $role = Role::findByName('manager');
    $this->actingAs($admin)->put(route('admin.roles.permissions.update', $role), ['permissions' => ['users.manage']])->assertRedirect();
    expect(Activity::where('event', 'permissions_updated')->sole()->properties['old'])->toBe(['activity.view']);
    $this->actingAs($manager->fresh())->get('/admin/users')->assertOk();
    $this->get('/admin/activity-logs')->assertForbidden();
});

it('protects the admin role permissions', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->put(route('admin.roles.permissions.update', Role::findByName('admin')), ['permissions' => []])->assertForbidden();
    expect(Role::findByName('admin')->permissions)->toHaveCount(3);
});

it('denies role permission changes without permission', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager)->put(route('admin.roles.permissions.update', Role::findByName('manager')), ['permissions' => ['roles.manage']])->assertForbidden();
});

it('rejects unknown permissions', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->put(route('admin.roles.permissions.update', Role::findByName('manager')), ['permissions' => ['unknown']])->assertSessionHasErrors('permissions.0');
});

it('assigns only employee on registration even when a role is submitted', function () {
    $this->post('/register', [
        'name' => 'Pegawai Baru', 'email' => 'pegawai@example.com',
        'password' => 'password', 'password_confirmation' => 'password', 'roles' => ['admin'],
    ])->assertRedirect(route('login', absolute: false));
    expect(User::where('email', 'pegawai@example.com')->sole()->getRoleNames()->all())->toBe(['employee']);
});

it('records changed account fields without passwords or tokens', function () {
    $user = User::factory()->create();
    Activity::query()->delete();
    $this->actingAs($user);
    $user->update(['name' => 'Nama Baru', 'password' => 'new-password', 'remember_token' => 'private-token']);
    $activity = Activity::sole();
    expect($activity->attribute_changes['attributes'])->toBe(['name' => 'Nama Baru'])
        ->and($activity->causer_id)->toBe($user->id)
        ->and($activity->toJson())->not->toContain('password', 'private-token');
    $user->update(['password' => 'another-password']);
    expect(Activity::count())->toBe(1);
});

it('logs successful login and logout but not failed login credentials', function () {
    $user = User::factory()->create();
    $this->post('/login', ['email' => $user->email, 'password' => 'wrong-password']);
    expect(Activity::where('log_name', 'authentication')->count())->toBe(0);
    $this->post('/login', ['email' => $user->email, 'password' => 'password']);
    $this->post('/logout');
    expect(Activity::where('log_name', 'authentication')->orderBy('id')->pluck('event')->all())->toBe(['login', 'logout']);
});

it('filters logs and includes model attribute changes', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin);
    $admin->update(['name' => 'Admin Baru']);
    activity('custom')->causedBy($admin)->log('Other log');
    $this->get('/admin/activity-logs?log_name=users')->assertInertia(fn (Assert $page) => $page
        ->component('Admin/ActivityLogs')
        ->where('filters.log_name', 'users')
        ->where('activities.data.0.log_name', 'users')
        ->where('activities.data.0.attribute_changes.attributes.name', 'Admin Baru')
        ->where('activities.total', 2));
});

it('seeds idempotently without overwriting configured non-admin permissions', function () {
    Role::findByName('manager')->syncPermissions(['users.manage']);
    $this->seed(RolePermissionSeeder::class);
    $this->seed(RolePermissionSeeder::class);
    expect(Role::count())->toBe(3)
        ->and(Role::findByName('manager')->permissions->pluck('name')->all())->toBe(['users.manage']);
});

it('grants admin to an existing user through the console and logs the action', function () {
    $user = User::factory()->create()->assignRole('employee');
    $this->artisan('app:grant-admin', ['email' => $user->email])->assertSuccessful();
    expect($user->fresh()->hasRole('admin'))->toBeTrue();
    expect(Activity::where('event', 'admin_granted')->sole()->subject_id)->toBe($user->id);
    $this->artisan('app:grant-admin', ['email' => 'missing@example.com'])->assertFailed();
});
