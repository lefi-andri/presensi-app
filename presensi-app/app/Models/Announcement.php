<?php

namespace App\Models;

use App\Casts\UtcDateTime;
use Illuminate\Database\Eloquent\Model;

class Announcement extends Model
{
    protected $fillable = ['created_by', 'title', 'category', 'body', 'publish_at', 'published_at'];

    protected function casts(): array
    {
        return ['publish_at' => UtcDateTime::class, 'published_at' => UtcDateTime::class];
    }

    public function mobileData(): array
    {
        return [
            'id' => (string) $this->id,
            'category' => $this->category,
            'title' => $this->title,
            'description' => $this->body,
            'date' => $this->publish_at->timezone('Asia/Jakarta')->format('d M Y H:i').' WIB',
            'publishedAt' => $this->published_at?->toIso8601String(),
            'color' => '#EAF3EC',
        ];
    }
}
