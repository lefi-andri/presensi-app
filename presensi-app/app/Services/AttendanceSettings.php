<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Arr;

class AttendanceSettings
{
    private ?array $resolved = null;

    public function values(): array
    {
        if ($this->resolved !== null) {
            return $this->resolved;
        }

        $defaults = Arr::only(config('attendance'), [
            'company', 'office', 'latitude', 'longitude', 'radius_meters',
            'max_accuracy_meters', 'start_time', 'end_time', 'work_days', 'holidays',
        ]);
        $stored = SystemSetting::find('attendance')?->value ?? [];

        return $this->resolved = $this->normalize(array_replace($defaults, Arr::only($stored, array_keys($defaults))));
    }

    public function save(array $values): SystemSetting
    {
        $values = $this->normalize(Arr::only($values, array_keys($this->values())));
        $setting = SystemSetting::updateOrCreate(['key' => 'attendance'], ['value' => $values]);
        $this->resolved = $values;

        return $setting;
    }

    private function normalize(array $values): array
    {
        foreach (['latitude', 'longitude'] as $key) {
            $values[$key] = is_numeric($values[$key] ?? null) ? (float) $values[$key] : null;
        }
        foreach (['radius_meters', 'max_accuracy_meters'] as $key) {
            $values[$key] = (int) $values[$key];
        }
        $values['work_days'] = array_values(array_unique(array_map('intval', $values['work_days'])));
        $values['holidays'] = array_values(array_unique($values['holidays']));
        sort($values['work_days']);
        sort($values['holidays']);

        return $values;
    }
}
