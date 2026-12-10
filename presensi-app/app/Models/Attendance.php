<?php

namespace App\Models;

use App\Casts\UtcDateTime;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attendance extends Model
{
    public const WORK_MODES = ['wfo' => 'Work from Office', 'wfh' => 'Work from Home', 'wfa' => 'Work from Anywhere'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['date' => 'immutable_date', 'check_in_at' => UtcDateTime::class, 'check_out_at' => UtcDateTime::class, 'late' => 'boolean'];
    }

    public function setDateAttribute($value): void
    {
        $this->attributes['date'] = CarbonImmutable::parse($value)->toDateString();
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function workRequest(): BelongsTo
    {
        return $this->belongsTo(LeaveRequest::class, 'work_request_id');
    }
}
