<?php

namespace App\Console\Commands;

use App\Services\ExpoPush;
use Illuminate\Console\Command;

class CheckPushReceipts extends Command
{
    protected $signature = 'announcements:receipts';

    protected $description = 'Periksa hasil pengiriman Expo dan nonaktifkan perangkat yang sudah tidak terdaftar';

    public function handle(ExpoPush $push): int
    {
        $push->receipts();

        return self::SUCCESS;
    }
}
