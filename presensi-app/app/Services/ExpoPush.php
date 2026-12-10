<?php

namespace App\Services;

use App\Models\AnnouncementPush;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ExpoPush
{
    private function client(): PendingRequest
    {
        $client = Http::acceptJson()->asJson()->connectTimeout(5)->timeout(15);

        return config('push.expo_access_token') ? $client->withToken(config('push.expo_access_token')) : $client;
    }

    public function send(int $id): void
    {
        DB::transaction(function () use ($id) {
            $push = AnnouncementPush::lockForUpdate()->find($id);
            if (! $push || $push->status !== 'pending' || ($push->next_attempt_at && $push->next_attempt_at > now('UTC')->toDateTimeString())) {
                return;
            }
            $push->load('device', 'notification.announcement');
            $device = $push->device;
            $session = $device ? DB::table('personal_access_tokens')->find($device->personal_access_token_id) : null;
            if (! $device || ! $session || $device->user_id !== $push->notification->user_id || ($session->expires_at && $session->expires_at <= now()->toDateTimeString())) {
                $push->update(['status' => 'failed', 'error' => 'SessionExpired']);

                return;
            }
            $push->increment('attempts');
            try {
                $announcement = $push->notification->announcement;
                $response = $this->client()->post('https://exp.host/--/api/v2/push/send', [
                    'to' => $device->getRawOriginal('token'),
                    'title' => $announcement->title,
                    'body' => Str::limit($announcement->body, 200),
                    'sound' => 'default', 'priority' => 'high', 'channelId' => 'announcements',
                    'data' => ['notificationId' => (string) $push->announcement_notification_id, 'announcementId' => (string) $announcement->id],
                ]);
                if ($response->status() === 429 || $response->serverError()) {
                    throw new RuntimeException('ExpoTemporarilyUnavailable');
                }
                if (! $response->successful()) {
                    $push->update(['status' => 'failed', 'error' => 'ExpoHTTP'.$response->status()]);

                    return;
                }
                $ticket = $response->json('data');
                if (($ticket['status'] ?? null) === 'ok' && ! empty($ticket['id'])) {
                    $push->update(['status' => 'accepted', 'ticket_id' => $ticket['id'], 'sent_at' => now('UTC'), 'error' => null]);
                } elseif (($ticket['status'] ?? null) === 'error') {
                    $error = $ticket['details']['error'] ?? 'ExpoRejected';
                    if ($error === 'MessageRateExceeded') {
                        throw new RuntimeException($error);
                    }
                    $push->update(['status' => 'failed', 'error' => $error]);
                    if ($error === 'DeviceNotRegistered') {
                        $device->delete();
                    }
                } else {
                    throw new RuntimeException('InvalidExpoResponse');
                }
            } catch (Throwable $failure) {
                // Keep the outbox item for a later scheduler run; never log push tokens.
                $push->update([
                    'status' => $push->attempts >= 5 ? 'failed' : 'pending', 'error' => 'PushRequestFailed',
                    'next_attempt_at' => now('UTC')->addSeconds(60 * (2 ** ($push->attempts - 1))),
                ]);
                report(new RuntimeException('Pengiriman push gagal untuk outbox '.$push->id.' (percobaan '.$push->attempts.').'));
            }
        });
    }

    public function receipts(): void
    {
        AnnouncementPush::where('status', 'accepted')->where('sent_at', '<=', now('UTC')->subMinutes(15))
            ->chunkById(500, function ($pushes) {
                $receipts = $this->client()->post('https://exp.host/--/api/v2/push/getReceipts', [
                    'ids' => $pushes->pluck('ticket_id')->all(),
                ])->throw()->json('data');
                foreach ($pushes as $push) {
                    $receipt = $receipts[$push->ticket_id] ?? null;
                    if (($receipt['status'] ?? null) === 'ok') {
                        $push->update(['status' => 'delivered']);
                    } elseif (($receipt['status'] ?? null) === 'error') {
                        $error = $receipt['details']['error'] ?? 'ReceiptError';
                        $push->update(['status' => 'failed', 'error' => $error]);
                        if ($error === 'DeviceNotRegistered') {
                            $push->device?->delete();
                        }
                    } elseif ($push->sent_at->lt(now('UTC')->subHours(23))) {
                        $push->update(['status' => 'failed', 'error' => 'ReceiptUnavailable']);
                    }
                }
            });
    }
}
