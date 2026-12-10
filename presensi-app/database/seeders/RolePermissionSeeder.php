<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (['users.manage', 'roles.manage', 'activity.view'] as $name) {
            Permission::findOrCreate($name, 'web');
        }

        // Preserve permission changes made through the application on later seed runs.
        foreach ([
            'admin' => ['users.manage', 'roles.manage', 'activity.view'],
            'manager' => ['activity.view'],
            'employee' => [],
        ] as $name => $permissions) {
            $role = Role::firstOrCreate(['name' => $name, 'guard_name' => 'web']);

            if ($role->wasRecentlyCreated || $name === 'admin') {
                $role->syncPermissions($permissions);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
