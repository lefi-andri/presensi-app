<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceResource;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\User;
use App\Services\WorkSchedule;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class AttendanceController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate(['month' => ['nullable', 'date_format:Y-m'], 'page' => ['nullable', 'integer', 'min:1']]);

        return AttendanceResource::collection(Attendance::where('user_id', $request->user()->id)
            ->when($data['month'] ?? null, fn ($query, $month) => $query->whereBetween('date', ["{$month}-01", CarbonImmutable::parse("{$month}-01")->endOfMonth()->toDateString()]))
            ->orderByDesc('date')->paginate(20));
    }

    public function checkIn(Request $request, WorkSchedule $schedule)
    {
        return $this->record($request, $schedule, false);
    }

    public function checkOut(Request $request, WorkSchedule $schedule)
    {
        return $this->record($request, $schedule, true);
    }

    private function record(Request $request, WorkSchedule $schedule, bool $checkout)
    {
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'numeric', 'min:0'],
            'captured_at' => ['required', 'date'],
            'mocked' => ['required', 'boolean', 'declined'],
            'selfie' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png', 'max:5120', 'dimensions:min_width=100,min_height=100,max_width=8192,max_height=8192'],
            'work_mode' => ['sometimes', 'required', Rule::in(array_keys(Attendance::WORK_MODES))],
        ]);

        $settings = $schedule->settings();
        if ((float) $data['accuracy'] > $settings['maxAccuracyMeters']) {
            throw ValidationException::withMessages(['accuracy' => ['GPS belum akurat. Pindah ke area terbuka dan coba lagi.']]);
        }
        $now = $schedule->now();
        $captured = CarbonImmutable::parse($data['captured_at']);
        if ($captured->lessThan($now->subMinutes(2)) || $captured->greaterThan($now->addSeconds(30))) {
            throw ValidationException::withMessages(['captured_at' => ['Lokasi kedaluwarsa. Ambil GPS dan selfie kembali.']]);
        }
        $distance = null;
        if ($settings['locationConfigured']) {
            $lat1 = deg2rad($settings['latitude']);
            $lat2 = deg2rad((float) $data['latitude']);
            $a = sin(($lat2 - $lat1) / 2) ** 2
                + cos($lat1) * cos($lat2) * sin(deg2rad((float) $data['longitude'] - $settings['longitude']) / 2) ** 2;
            $distance = 6371000 * 2 * asin(sqrt(min(1, max(0, $a))));
        }

        $photo = null;
        try {
            $attendance = DB::transaction(function () use ($request, $schedule, $settings, $checkout, $data, $now, $distance, &$photo) {
                // Serialize attendance and leave changes for the same user.
                User::whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
                $date = $now->toDateString();
                $attendance = Attendance::where('user_id', $request->user()->id)->where('date', $date)->first();
                $mode = $checkout ? ($attendance?->work_mode ?? 'wfo') : ($data['work_mode'] ?? 'wfo');

                if ($checkout) {
                    abort_unless($attendance, 409, 'Catat presensi masuk terlebih dahulu.');
                    abort_if($attendance->check_out_at, 409, 'Presensi pulang hari ini sudah tercatat.');
                    if (isset($data['work_mode']) && $data['work_mode'] !== $mode) {
                        throw ValidationException::withMessages(['work_mode' => ['Mode presensi pulang harus sama dengan presensi masuk.']]);
                    }
                } else {
                    abort_if($attendance, 409, 'Presensi masuk hari ini sudah tercatat.');
                    abort_unless($schedule->isWorkDay($now), 422, 'Hari ini bukan hari kerja.');
                    $approved = LeaveRequest::where('user_id', $request->user()->id)->where('date', $date)->where('status', 'approved')->get();
                    abort_if($approved->whereIn('type', LeaveRequest::ABSENCE_TYPES)->isNotEmpty(), 409, 'Pengajuan hari ini sudah disetujui.');
                    $workRequest = $approved->first(fn ($item) => (LeaveRequest::REMOTE_TYPES[$item->type] ?? null) === $mode);
                    if ($mode !== 'wfo' && ! $workRequest) {
                        throw ValidationException::withMessages(['work_mode' => ['Ajukan '.Attendance::WORK_MODES[$mode].' untuk hari ini dan tunggu persetujuan admin atau manager terlebih dahulu.']]);
                    }
                    $attendance = new Attendance([
                        'user_id' => $request->user()->id,
                        'date' => $date,
                        'check_in_at' => $now->utc(),
                        'late' => $now->format('H:i') > $settings['startTime'],
                        'scheduled_start' => $settings['startTime'],
                        'scheduled_end' => $settings['endTime'],
                        'work_mode' => $mode,
                        'work_request_id' => $workRequest?->id,
                    ]);
                }

                if ($mode === 'wfo') {
                    abort_unless($settings['locationConfigured'], 503, 'Koordinat kantor belum dikonfigurasi. Hubungi admin.');
                    if ($distance > $settings['radiusMeters']) {
                        throw ValidationException::withMessages(['latitude' => ['Lokasi di luar radius kantor. Jarak '.round($distance).' meter; batas '.$settings['radiusMeters'].' meter.']]);
                    }
                }

                $kind = $checkout ? 'check_out' : 'check_in';
                $photo = $request->file('selfie')->store('attendance/'.$request->user()->id, 'local');
                abort_unless($photo, 503, 'Foto tidak dapat disimpan. Silakan coba lagi.');
                $attendance->fill([
                    "{$kind}_at" => $now->utc(),
                    "{$kind}_latitude" => $data['latitude'],
                    "{$kind}_longitude" => $data['longitude'],
                    "{$kind}_accuracy" => $data['accuracy'],
                    "{$kind}_distance" => $distance === null ? null : (int) round($distance),
                    "{$kind}_photo" => $photo,
                ])->save();
                activity('attendance')->causedBy($request->user())->performedOn($attendance)->event($kind)
                    ->withProperties(['work_mode' => $mode, 'work_request_id' => $attendance->work_request_id])
                    ->log('Presensi '.($checkout ? 'pulang' : 'masuk').' melalui mobile');

                return $attendance;
            });
        } catch (Throwable $exception) {
            if ($photo) {
                Storage::disk('local')->delete($photo);
            }
            throw $exception;
        }

        return (new AttendanceResource($attendance))->response()->setStatusCode($checkout ? 200 : 201);
    }

    public function photo(Request $request, Attendance $attendance, string $kind)
    {
        abort_unless($attendance->user_id === $request->user()->id || $request->user()->hasAnyRole(['admin', 'manager']), 403);
        $path = $attendance->{$kind === 'in' ? 'check_in_photo' : 'check_out_photo'};
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
