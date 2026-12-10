<?php

namespace App\Http\Controllers;

use App\Services\ScheduleCalendar;
use Illuminate\Http\Request;
use Inertia\Inertia;

class WorkScheduleController extends Controller
{
    public function __invoke(Request $request, ScheduleCalendar $calendar)
    {
        $schedule = $calendar->forUser($request->user(), $request->all());

        return $request->is('api/*') ? response()->json(['data' => $schedule]) : Inertia::render('WorkSchedule', ['schedule' => $schedule]);
    }
}
