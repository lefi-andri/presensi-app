<?php

namespace App\Models;

use App\Casts\UtcDateTime;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnnouncementPush extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['sent_at' => UtcDateTime::class];
    }

    public function notification(): BelongsTo
    {
        return $this->belongsTo(AnnouncementNotification::class, 'announcement_notification_id');
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(PushDevice::class, 'push_device_id');
    }
}
