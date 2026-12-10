<?php

namespace App\Services;

use App\Models\Announcement;
use App\Models\AnnouncementNotification;
use App\Models\AnnouncementPush;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class PublishAnnouncement
{
    public function publish(int $id): bool
    {
        return DB::transaction(function () use ($id) {
            $announcement = Announcement::lockForUpdate()->find($id);
            if (! $announcement || $announcement->published_at || $announcement->publish_at->isFuture()) {
                return false;
            }
            // Publishing and recipient creation commit together, including the durable push outbox.
            $now = now('UTC');
            User::select('id')->chunkById(500, function ($users) use ($announcement, $now) {
                AnnouncementNotification::insert($users->map(fn ($user) => [
                    'announcement_id' => $announcement->id, 'user_id' => $user->id,
                    'created_at' => $now, 'updated_at' => $now,
                ])->all());
            });
            $devices = DB::table('push_devices')
                ->join('personal_access_tokens', 'personal_access_tokens.id', '=', 'push_devices.personal_access_token_id')
                ->join('announcement_notifications', function ($join) use ($announcement) {
                    $join->on('announcement_notifications.user_id', '=', 'push_devices.user_id')
                        ->where('announcement_notifications.announcement_id', $announcement->id);
                })
                ->where(function ($query) {
                    // Sanctum uses the application's datetime casts for session expiry.
                    $query->whereNull('personal_access_tokens.expires_at')->orWhere('personal_access_tokens.expires_at', '>', now());
                })
                ->select('push_devices.id as device_id', 'announcement_notifications.id as notification_id');
            $devices->orderBy('push_devices.id')->chunk(500, function ($devices) use ($now) {
                AnnouncementPush::insert($devices->map(fn ($device) => [
                    'announcement_notification_id' => $device->notification_id, 'push_device_id' => $device->device_id,
                    'status' => 'pending', 'created_at' => $now, 'updated_at' => $now,
                ])->all());
            });
            $announcement->update(['published_at' => $now]);

            return true;
        });
    }
}
