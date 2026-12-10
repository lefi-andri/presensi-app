<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LeaveRequestResource;
use App\Models\LeaveRequest;
use App\Services\LeaveRequests;
use Illuminate\Http\Request;

class LeaveRequestController extends Controller
{
    public function index(Request $request)
    {
        return LeaveRequestResource::collection(LeaveRequest::with('reviewer')->where('user_id', $request->user()->id)->orderByDesc('id')->paginate(20));
    }

    public function store(Request $request, LeaveRequests $requests)
    {
        return (new LeaveRequestResource($requests->submit($request->user(), $request->all())))->response()->setStatusCode(201);
    }

    public function destroy(Request $request, LeaveRequest $leaveRequest, LeaveRequests $requests)
    {
        $requests->cancel($request->user(), $leaveRequest);

        return response()->noContent();
    }

    public function reviews(Request $request)
    {
        return LeaveRequestResource::collection(LeaveRequest::with('user')->where('user_id', '!=', $request->user()->id)->where('status', 'pending')->oldest()->paginate(20));
    }

    public function review(Request $request, LeaveRequest $leaveRequest, LeaveRequests $requests)
    {
        return new LeaveRequestResource($requests->review($request->user(), $leaveRequest, $request->all())->load('reviewer'));
    }
}
