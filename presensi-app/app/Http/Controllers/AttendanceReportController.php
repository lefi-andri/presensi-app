<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use App\Services\WorkSchedule;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AttendanceReportController extends Controller
{
    public function __invoke(Request $request, WorkSchedule $schedule): Response
    {
        $filters = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:2100-12-31'],
            'page' => ['nullable', 'integer', 'min:1'],
            'work_mode' => ['nullable', Rule::in(array_keys(Attendance::WORK_MODES))],
        ]);
        $timezone = config('attendance.timezone');
        $date = CarbonImmutable::parse($filters['date'] ?? $schedule->now()->toDateString(), $timezone)->startOfDay();
        $dateKey = $date->toDateString();
        $mode = $filters['work_mode'] ?? null;
        $calendar = Attendance::query()
            ->when($mode, fn ($query) => $query->where('work_mode', $mode))
            ->whereBetween('date', [$date->startOfMonth()->toDateString(), $date->endOfMonth()->toDateString()])
            ->selectRaw('date, COUNT(*) AS total, SUM(CASE WHEN late = 1 THEN 1 ELSE 0 END) AS late_count, COUNT(check_out_at) AS checked_out')
            ->groupBy('date')->orderBy('date')->get()
            ->mapWithKeys(fn (Attendance $day) => [$day->date->toDateString() => [
                'total' => (int) $day->total,
                'late' => (int) $day->late_count,
                'checkedOut' => (int) $day->checked_out,
            ]]);

        return Inertia::render('Admin/Attendances', [
            'date' => $dateKey,
            'today' => $schedule->now()->toDateString(),
            'timezone' => $timezone,
            'calendar' => $calendar,
            'workModeFilter' => $mode,
            'summary' => $calendar->get($dateKey, ['total' => 0, 'late' => 0, 'checkedOut' => 0]),
            'attendances' => Attendance::query()->with(['user:id,name,email', 'workRequest:id,reason'])
                ->when($mode, fn ($query) => $query->where('work_mode', $mode))
                ->where('date', $dateKey)->orderBy('check_in_at')->orderBy('id')
                ->paginate(20)->appends(['date' => $dateKey, 'work_mode' => $mode])
                ->through(fn (Attendance $attendance) => [
                    'id' => $attendance->id,
                    'user' => ['name' => $attendance->user?->name ?? 'Pengguna dihapus', 'email' => $attendance->user?->email],
                    'checkIn' => $attendance->check_in_at?->timezone($timezone)->format('H:i'),
                    'checkOut' => $attendance->check_out_at?->timezone($timezone)->format('H:i'),
                    'late' => $attendance->late,
                    'workMode' => $attendance->work_mode ?? 'wfo',
                    'workRequestId' => $attendance->work_request_id,
                    'workRequestReason' => $attendance->workRequest?->reason,
                    'checkInDistance' => $attendance->check_in_distance,
                    'checkOutDistance' => $attendance->check_out_distance,
                    'checkInPhoto' => $attendance->check_in_photo ? route('admin.attendances.photo', [$attendance, 'in']) : null,
                    'checkOutPhoto' => $attendance->check_out_photo ? route('admin.attendances.photo', [$attendance, 'out']) : null,
                ]),
        ]);
    }

    public function photo(Attendance $attendance, string $kind): StreamedResponse
    {
        $path = $attendance->{$kind === 'in' ? 'check_in_photo' : 'check_out_photo'};
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
