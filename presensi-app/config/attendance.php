<?php

return [
    'timezone' => 'Asia/Jakarta',
    'company' => env('ATTENDANCE_COMPANY', 'Presensi Karyawan'),
    'office' => env('ATTENDANCE_OFFICE', 'Kantor Pusat'),
    'latitude' => env('ATTENDANCE_LATITUDE'),
    'longitude' => env('ATTENDANCE_LONGITUDE'),
    'radius_meters' => (int) env('ATTENDANCE_RADIUS_METERS', 100),
    'max_accuracy_meters' => (int) env('ATTENDANCE_MAX_ACCURACY_METERS', 100),
    'start_time' => env('ATTENDANCE_START_TIME', '08:00'),
    'end_time' => env('ATTENDANCE_END_TIME', '17:00'),
    'work_days' => [1, 2, 3, 4, 5],
    'holidays' => [], // YYYY-MM-DD; maintain the organization's holiday calendar here.
];
