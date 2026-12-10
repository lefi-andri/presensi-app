<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

class ActivityLogController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $filters = $request->validate(['log_name' => ['nullable', 'string', 'max:100']]);

        return Inertia::render('Admin/ActivityLogs', [
            'activities' => Activity::query()->with('causer')
                ->when($filters['log_name'] ?? null, fn ($query, $name) => $query->where('log_name', $name))
                ->latest('id')->paginate(20)->withQueryString()
                ->through(fn (Activity $activity) => [
                    'id' => $activity->id,
                    'log_name' => $activity->log_name,
                    'description' => $activity->description,
                    'event' => $activity->event,
                    'causer' => $activity->causer?->name ?? 'Sistem',
                    'subject' => $activity->subject_type ? class_basename($activity->subject_type).' #'.$activity->subject_id : null,
                    'properties' => $activity->properties,
                    'attribute_changes' => $activity->attribute_changes,
                    'created_at' => $activity->created_at?->toIso8601String(),
                ]),
            'logNames' => Activity::query()->distinct()->orderBy('log_name')->pluck('log_name'),
            'filters' => $filters,
        ]);
    }
}
