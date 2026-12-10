<?php

namespace App\Services;

use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Validator;

class ScheduleCalendar
{
    public function __construct(private WorkSchedule $schedule, private NationalHolidays $holidays) {}

    public function forUser(User $user, array $input): array
    {
        $data = Validator::make($input, ['month' => ['nullable', 'date_format:Y-m']])->validate();
        $month = $data['month'] ?? $this->schedule->now()->format('Y-m');
        $start = CarbonImmutable::createFromFormat('!Y-m', $month, config('attendance.timezone'));
        $national = $this->holidays->forYear($start->year);
        $nationalDates = array_column($national['days'], 'name', 'date');
        $requests = LeaveRequest::where('user_id', $user->id)->where('status', 'approved')
            ->whereBetween('date', [$start->toDateString(), $start->endOfMonth()->toDateString()])
            ->get()->keyBy(fn ($item) => $item->date->toDateString());
        $days = [];
        for ($day = $start; $day->month === $start->month; $day = $day->addDay()) {
            $days[] = ['date' => $day->toDateString(), 'isWorkDay' => $this->schedule->isWorkDay($day), 'requestType' => $requests->get($day->toDateString())?->type, 'nationalHoliday' => $nationalDates[$day->toDateString()] ?? null];
        }

        return ['today' => $this->schedule->now()->toDateString(), 'month' => $month, 'settings' => $this->schedule->settings(), 'days' => $days, 'nationalHolidaySource' => ['official' => $national['official'], 'url' => $national['source']]];
    }
}
