<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        DB::transaction(function () {
            foreach ([
                'admin' => 'Admin Demo',
                'manager' => 'Manager Demo',
                'employee' => 'Employee Demo',
            ] as $role => $name) {
                $user = User::firstOrCreate(
                    ['email' => "{$role}@example.com"],
                    [
                        'name' => $name,
                        'email_verified_at' => now(),
                        'password' => 'password',
                    ],
                );

                // Preserve existing accounts, including their password and assigned roles.
                if ($user->wasRecentlyCreated) {
                    $user->assignRole($role);
                }
            }
        });
    }
}
