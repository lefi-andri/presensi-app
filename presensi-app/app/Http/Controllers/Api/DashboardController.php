<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceResource;
use App\Models\Announcement;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Services\WorkSchedule;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request, WorkSchedule $schedule)
    {
        $now = $schedule->now();
        $records = Attendance::where('user_id', $request->user()->id)->whereBetween('date', [$now->startOfMonth()->toDateString(), $now->toDateString()])->get();
        $leaveDates = LeaveRequest::where('user_id', $request->user()->id)->whereIn('type', LeaveRequest::ABSENCE_TYPES)->where('status', 'approved')->whereBetween('date', [$now->startOfMonth()->toDateString(), $now->endOfMonth()->toDateString()])->pluck('date')->map(fn ($date) => substr($date, 0, 10));
        $workApproval = LeaveRequest::where('user_id', $request->user()->id)->where('date', $now->toDateString())
            ->whereIn('type', array_keys(LeaveRequest::REMOTE_TYPES))->where('status', 'approved')->first();
        $covered = $records->pluck('date')->map->toDateString()->merge($leaveDates);
        $absent = 0;
        $joined = $request->user()->created_at->timezone(config('attendance.timezone'))->toDateString();
        for ($day = $now->startOfMonth(); $day->lessThan($now->startOfDay()); $day = $day->addDay()) {
            if ($day->toDateString() >= $joined && $schedule->isWorkDay($day) && ! $covered->contains($day->toDateString())) {
                $absent++;
            }
        }
        $late = $records->where('late', true)->count();

        return response()->json(['data' => [
            'today' => $now->toDateString(),
            'serverTime' => $now->toIso8601String(),
            'settings' => $schedule->settings(),
            'availableWorkModes' => $workApproval ? ['wfo', LeaveRequest::REMOTE_TYPES[$workApproval->type]] : ['wfo'],
            'todayWorkApproval' => $workApproval ? ['id' => (string) $workApproval->id, 'type' => $workApproval->type, 'reason' => $workApproval->reason] : null,
            'todayRecord' => ($record = $records->first(fn ($record) => $record->date->toDateString() === $now->toDateString())) ? new AttendanceResource($record) : null,
            'recentRecords' => AttendanceResource::collection(Attendance::where('user_id', $request->user()->id)->orderByDesc('date')->limit(5)->get()),
            'stats' => [
                'present' => $records->count(),
                'late' => $late,
                'leave' => $leaveDates->count(),
                'absent' => $absent,
                'onTimeRate' => $records->count() ? (int) round(($records->count() - $late) / $records->count() * 100) : 0,
            ],
            'announcements' => Announcement::whereNotNull('published_at')->orderByDesc('publish_at')->orderByDesc('id')->limit(5)->get()->map->mobileData(),
        ]]);
    }
}
