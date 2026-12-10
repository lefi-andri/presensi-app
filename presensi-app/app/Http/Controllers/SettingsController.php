<?php

namespace App\Http\Controllers;

use App\Services\AttendanceSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function edit(AttendanceSettings $settings): Response
    {
        return Inertia::render('Admin/Settings', [
            'settings' => $settings->values(),
            'timezone' => config('attendance.timezone'),
        ]);
    }

    public function update(Request $request, AttendanceSettings $settings): RedirectResponse
    {
        $values = $request->validate([
            'company' => ['required', 'string', 'max:150'],
            'office' => ['required', 'string', 'max:150'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
            'radius_meters' => ['required', 'integer', 'between:1,10000'],
            'max_accuracy_meters' => ['required', 'integer', 'between:1,1000'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'work_days' => ['required', 'array', 'min:1', 'max:7'],
            'work_days.*' => ['required', 'integer', 'between:1,7', 'distinct'],
            'holidays' => ['present', 'array', 'max:366'],
            'holidays.*' => ['required', 'date_format:Y-m-d', 'distinct'],
        ], [
            'latitude.required_with' => 'Latitude dan longitude harus diisi berpasangan.',
            'longitude.required_with' => 'Latitude dan longitude harus diisi berpasangan.',
            'end_time.after' => 'Jam pulang harus setelah jam masuk pada hari yang sama.',
            'work_days.required' => 'Pilih minimal satu hari kerja.',
            'holidays.*.date_format' => 'Tanggal libur harus berupa tanggal valid dengan format YYYY-MM-DD.',
        ]);

        DB::transaction(function () use ($request, $settings, $values) {
            $old = $settings->values();
            $setting = $settings->save($values);
            if ($old !== $settings->values()) {
                // Activity subjects use numeric IDs; settings are keyed by a string.
                activity('settings')->causedBy($request->user())
                    ->event('attendance_settings_updated')
                    ->withProperties([
                        'setting_key' => $setting->getKey(),
                        'old' => $old,
                        'settings' => $settings->values(),
                    ])
                    ->log('Pengaturan sistem presensi diperbarui');
            }
        });

        return to_route('admin.settings.edit')->with('success', 'Pengaturan presensi berhasil disimpan dan langsung digunakan oleh API mobile.');
    }
}
