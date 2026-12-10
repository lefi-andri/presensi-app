<?php

namespace App\Services;

use Carbon\CarbonImmutable;

class WorkSchedule
{
    public function __construct(private AttendanceSettings $attendanceSettings) {}

    public function now(): CarbonImmutable
    {
        return CarbonImmutable::now(config('attendance.timezone'));
    }

    public function isWorkDay(CarbonImmutable $date): bool
    {
        $values = $this->attendanceSettings->values();

        return in_array($date->dayOfWeekIso, $values['work_days'], true)
            && ! in_array($date->toDateString(), $values['holidays'], true);
    }

    public function settings(): array
    {
        $values = $this->attendanceSettings->values();
        $latitude = $values['latitude'];
        $longitude = $values['longitude'];
        $configured = is_numeric($latitude) && is_numeric($longitude)
            && abs((float) $latitude) <= 90 && abs((float) $longitude) <= 180
            && $values['radius_meters'] > 0 && $values['max_accuracy_meters'] > 0;

        return [
            'timezone' => config('attendance.timezone'),
            'company' => $values['company'],
            'office' => $values['office'],
            'startTime' => $values['start_time'],
            'endTime' => $values['end_time'],
            'workDays' => $values['work_days'],
            'holidays' => $values['holidays'],
            'latitude' => $configured ? (float) $latitude : null,
            'longitude' => $configured ? (float) $longitude : null,
            'radiusMeters' => $values['radius_meters'],
            'maxAccuracyMeters' => $values['max_accuracy_meters'],
            'locationConfigured' => $configured,
        ];
    }
}
