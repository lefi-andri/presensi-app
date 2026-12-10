<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

it('creates a working login for each default role', function (string $role, array $permissions) {
    $this->seed(DatabaseSeeder::class);

    $user = User::where('email', "{$role}@example.com")->sole();

    expect($user->getRoleNames()->all())->toBe([$role])
        ->and($user->email_verified_at)->not->toBeNull()
        ->and($user->getAllPermissions()->pluck('name')->sort()->values()->all())->toBe($permissions)
        ->and(Hash::check('password', $user->password))->toBeTrue();

    $this->post('/login', ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('dashboard', absolute: false));

    $this->assertAuthenticatedAs($user);
})->with([
    ['admin', ['activity.view', 'roles.manage', 'users.manage']],
    ['manager', ['activity.view']],
    ['employee', []],
]);

it('can run again without duplicating users or resetting existing accounts', function () {
    $this->seed(DatabaseSeeder::class);

    $admin = User::where('email', 'admin@example.com')->sole();
    $admin->forceFill([
        'name' => 'Nama Diubah',
        'password' => 'changed-password',
        'email_verified_at' => null,
    ])->save();
    $admin->syncRoles(['employee']);

    $this->seed(DatabaseSeeder::class);

    expect(User::count())->toBe(3)
        ->and($admin->fresh()->name)->toBe('Nama Diubah')
        ->and(Hash::check('changed-password', $admin->fresh()->password))->toBeTrue()
        ->and($admin->fresh()->email_verified_at)->toBeNull()
        ->and($admin->fresh()->getRoleNames()->all())->toBe(['employee']);
});

it('does not alter an existing account that uses a demo email', function () {
    $user = User::factory()->unverified()->create([
        'email' => 'admin@example.com',
        'password' => 'existing-password',
    ]);

    $this->seed(DatabaseSeeder::class);

    expect($user->fresh()->getRoleNames())->toBeEmpty()
        ->and($user->fresh()->email_verified_at)->toBeNull()
        ->and(Hash::check('existing-password', $user->fresh()->password))->toBeTrue();
});

it('seeds roles without demo accounts in production', function () {
    app()->instance('env', 'production');

    $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])
        ->assertSuccessful();

    expect(User::count())->toBe(0)
        ->and(Role::count())->toBe(3);
});
