<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AttendanceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'date' => $this->date->toDateString(),
            'checkIn' => $this->check_in_at->timezone(config('attendance.timezone'))->format('H:i'),
            'checkOut' => $this->check_out_at?->timezone(config('attendance.timezone'))->format('H:i'),
            'late' => $this->late,
            'workMode' => $this->work_mode ?? 'wfo',
            'workRequestId' => $this->work_request_id,
            'checkInDistance' => $this->check_in_distance,
            'checkOutDistance' => $this->check_out_distance,
        ];
    }
}
