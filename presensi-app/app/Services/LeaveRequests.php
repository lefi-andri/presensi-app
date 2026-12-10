<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class LeaveRequests
{
    public function __construct(private WorkSchedule $schedule) {}

    public function submit(User $user, array $input): LeaveRequest
    {
        if (is_string($input['reason'] ?? null)) {
            $input['reason'] = trim($input['reason']);
        }
        $data = Validator::make($input, [
            'type' => ['required', Rule::in(LeaveRequest::TYPES)],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.$this->schedule->now()->toDateString()],
            'reason' => ['required', 'string', 'min:10', 'max:500'],
        ])->validate();
        abort_unless($this->schedule->isWorkDay(CarbonImmutable::parse($data['date'])), 422, 'Pengajuan hanya untuk hari kerja.');

        return DB::transaction(function () use ($user, $data) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            abort_if(LeaveRequest::where('user_id', $user->id)->where('date', $data['date'])->whereIn('status', ['pending', 'approved'])->exists(), 409, 'Sudah ada pengajuan aktif pada tanggal ini.');
            abort_if(Attendance::where('user_id', $user->id)->where('date', $data['date'])->exists(), 409, 'Presensi tanggal ini sudah tercatat.');
            $leave = LeaveRequest::create([...$data, 'user_id' => $user->id, 'status' => 'pending']);
            activity('leave')->causedBy($user)->performedOn($leave)->event('submitted')->log('Pengajuan dibuat');

            return $leave;
        });
    }

    public function cancel(User $user, LeaveRequest $request): void
    {
        abort_unless($request->user_id === $user->id, 403);
        DB::transaction(function () use ($user, $request) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $leave = $request->fresh();
            abort_unless($leave->status === 'pending', 409, 'Hanya pengajuan menunggu yang dapat dibatalkan.');
            $leave->update(['status' => 'cancelled']);
            activity('leave')->causedBy($user)->performedOn($leave)->event('cancelled')->log('Pengajuan dibatalkan');
        });
    }

    public function review(User $user, LeaveRequest $request, array $input): LeaveRequest
    {
        abort_unless($user->hasAnyRole(['admin', 'manager']), 403);
        abort_if($request->user_id === $user->id, 403, 'Anda tidak dapat menyetujui pengajuan sendiri.');
        $data = Validator::make($input, [
            'status' => ['required', Rule::in(['approved', 'rejected'])],
            'review_note' => ['nullable', 'string', 'max:500'],
        ])->validate();

        return DB::transaction(function () use ($user, $request, $data) {
            User::whereKey($request->user_id)->lockForUpdate()->firstOrFail();
            $leave = $request->fresh();
            abort_unless($leave->status === 'pending', 409, 'Pengajuan sudah diproses.');
            if ($data['status'] === 'approved') {
                abort_if(Attendance::where('user_id', $leave->user_id)->where('date', $leave->date->toDateString())->exists(), 409, 'Pegawai sudah mencatat presensi pada tanggal ini.');
            }
            $leave->update([...$data, 'reviewer_id' => $user->id, 'reviewed_at' => now()]);
            activity('leave')->causedBy($user)->performedOn($leave)->event($data['status'])->log('Pengajuan diproses');

            return $leave;
        });
    }
}
