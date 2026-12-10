<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LeaveRequest extends Model
{
    public const ABSENCE_TYPES = ['Cuti tahunan', 'Izin sakit', 'Izin pribadi', 'Dinas luar'];

    public const REMOTE_TYPES = ['Work from home' => 'wfh', 'Work from anywhere' => 'wfa'];

    public const TYPES = [...self::ABSENCE_TYPES, 'Work from home', 'Work from anywhere'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['date' => 'immutable_date', 'reviewed_at' => 'immutable_datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function setDateAttribute($value): void
    {
        $this->attributes['date'] = CarbonImmutable::parse($value)->toDateString();
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }
}
