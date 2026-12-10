<?php

namespace App\Http\Controllers;

use App\Http\Resources\LeaveRequestResource;
use App\Models\LeaveRequest;
use App\Services\LeaveRequests;
use App\Services\WorkSchedule;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class LeaveRequestController extends Controller
{
    public function index(Request $request, WorkSchedule $schedule)
    {
        $filters = $request->validate([
            'type' => ['nullable', Rule::in(LeaveRequest::TYPES)],
            'status' => ['nullable', Rule::in(['pending', 'approved', 'rejected', 'cancelled'])],
        ]);
        $canReview = $request->user()->hasAnyRole(['admin', 'manager']);
        $requests = LeaveRequest::with('reviewer')->where('user_id', $request->user()->id)
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->orderByDesc('id')->paginate(10)->withQueryString();
        $reviews = $canReview ? LeaveRequest::with('user')->where('user_id', '!=', $request->user()->id)
            ->where('status', 'pending')->oldest()->paginate(10, ['*'], 'review_page')->withQueryString() : null;

        return Inertia::render('Requests', [
            'requests' => $requests->through(fn ($item) => (new LeaveRequestResource($item))->resolve($request)),
            'reviews' => $reviews?->through(fn ($item) => (new LeaveRequestResource($item))->resolve($request)),
            'types' => LeaveRequest::TYPES, 'filters' => $filters, 'canReview' => $canReview,
            'today' => $schedule->now()->toDateString(), 'settings' => $schedule->settings(),
        ]);
    }

    private function perform(callable $action, string $message)
    {
        try {
            $action();
        } catch (HttpExceptionInterface $error) {
            if (! in_array($error->getStatusCode(), [409, 422], true)) {
                throw $error;
            }

            return back()->withErrors(['request' => $error->getMessage()]);
        }

        return to_route('requests.index')->with('success', $message);
    }

    public function store(Request $request, LeaveRequests $requests)
    {
        return $this->perform(fn () => $requests->submit($request->user(), $request->all()), 'Pengajuan dikirim dan menunggu persetujuan.');
    }

    public function destroy(Request $request, LeaveRequest $leaveRequest, LeaveRequests $requests)
    {
        return $this->perform(fn () => $requests->cancel($request->user(), $leaveRequest), 'Pengajuan dibatalkan.');
    }

    public function review(Request $request, LeaveRequest $leaveRequest, LeaveRequests $requests)
    {
        return $this->perform(fn () => $requests->review($request->user(), $leaveRequest, $request->all()), 'Keputusan pengajuan disimpan.');
    }
}
