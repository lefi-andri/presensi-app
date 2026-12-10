<?php

namespace App\Console\Commands;

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class GrantAdmin extends Command
{
    protected $signature = 'app:grant-admin {email : Email pengguna yang sudah terdaftar}';

    protected $description = 'Memberikan role admin kepada pengguna yang sudah terdaftar';

    public function handle(): int
    {
        $user = User::where('email', $this->argument('email'))->first();

        if (! $user) {
            $this->error('Pengguna tidak ditemukan. Daftarkan akun terlebih dahulu.');

            return self::FAILURE;
        }

        DB::transaction(function () use ($user) {
            (new RolePermissionSeeder)->run();
            $user->assignRole('admin');

            activity('access-control')->performedOn($user)
                ->withProperties(['source' => 'console', 'role' => 'admin'])
                ->event('admin_granted')->log('Role admin diberikan melalui console');
        });

        $this->info("Role admin diberikan kepada {$user->email}.");

        return self::SUCCESS;
    }
}
