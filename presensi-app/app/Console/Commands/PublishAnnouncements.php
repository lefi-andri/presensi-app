<?php

namespace App\Console\Commands;

use App\Models\Announcement;
use App\Models\AnnouncementPush;
use App\Services\ExpoPush;
use App\Services\PublishAnnouncement;
use Illuminate\Console\Command;

class PublishAnnouncements extends Command
{
    protected $signature = 'announcements:publish';

    protected $description = 'Tayangkan pengumuman jatuh tempo dan kirim antrean push Android';

    public function handle(PublishAnnouncement $publisher, ExpoPush $push): int
    {
        $published = 0;
        Announcement::whereNull('published_at')->where('publish_at', '<=', now('UTC'))->select('id')
            ->chunkById(100, function ($announcements) use ($publisher, &$published) {
                foreach ($announcements as $announcement) {
                    $published += (int) $publisher->publish($announcement->id);
                }
            });
        AnnouncementPush::where('status', 'pending')->where(fn ($query) => $query->whereNull('next_attempt_at')->orWhere('next_attempt_at', '<=', now('UTC')))
            ->orderBy('id')->limit(500)->pluck('id')->each(fn ($id) => $push->send($id));
        $this->info($published.' pengumuman ditayangkan.');

        return self::SUCCESS;
    }
}
