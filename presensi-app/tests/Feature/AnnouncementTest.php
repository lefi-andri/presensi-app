<?php

use App\Models\Announcement;
use App\Models\AnnouncementNotification;
use App\Models\AnnouncementPush;
use App\Models\PushDevice;
use App\Models\User;
use App\Services\ExpoPush;
use App\Services\PublishAnnouncement;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->travelTo(CarbonImmutable::parse('2026-12-08 08:00:00', 'Asia/Jakarta'));
    Http::preventStrayRequests();
});

function announcementPayload(array $changes = []): array
{
    return [...['title' => 'Rapat tim', 'category' => 'HR', 'body' => "Rapat seluruh karyawan.\nMohon hadir tepat waktu.", 'publish_at' => '2026-12-08T09:00'], ...$changes];
}

function announcementDevice(User $user, string $token = 'ExponentPushToken[test-device]'): PushDevice
{
    $session = $user->createToken('android', ['presensi'], now()->addDays(30));

    return PushDevice::create(['user_id' => $user->id, 'personal_access_token_id' => $session->accessToken->id, 'token' => $token]);
}

function publishedAnnouncement(): Announcement
{
    $announcement = Announcement::create([...announcementPayload(), 'publish_at' => now('UTC')]);
    app(PublishAnnouncement::class)->publish($announcement->id);

    return $announcement->fresh();
}

it('requires an admin for every announcement management action', function () {
    $this->get('/admin/announcements')->assertRedirect('/login');
    $item = Announcement::create([...announcementPayload(), 'publish_at' => now('UTC')->addHour()]);
    foreach (['employee', 'manager'] as $role) {
        $this->actingAs(User::factory()->create()->assignRole($role));
        $this->get('/admin/announcements')->assertForbidden();
        $this->post('/admin/announcements', announcementPayload())->assertForbidden();
        $this->put('/admin/announcements/'.$item->id, announcementPayload())->assertForbidden();
        $this->delete('/admin/announcements/'.$item->id)->assertForbidden();
    }
});

it('stores schedules in UTC and hides scheduled announcements from the app until due', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $employee = User::factory()->create();
    $this->actingAs($admin)->post('/admin/announcements', announcementPayload())->assertRedirect('/admin/announcements');
    $item = Announcement::sole();
    expect($item->publish_at->format('Y-m-d H:i:s'))->toBe('2026-12-08 02:00:00');
    $this->get('/admin/announcements')->assertInertia(fn (Assert $page) => $page->component('Admin/Announcements')->where('announcements.data.0.publish_at', '2026-12-08T09:00'));
    Sanctum::actingAs($employee);
    $this->getJson('/api/v1/announcements')->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/dashboard')->assertJsonCount(0, 'data.announcements');
    $this->getJson('/api/v1/notifications')->assertJsonPath('unreadCount', 0);
    $this->artisan('announcements:publish')->assertSuccessful();
    expect($item->fresh()->published_at)->toBeNull();
    $this->travelTo(CarbonImmutable::parse('2026-12-08 09:00:00', 'Asia/Jakarta'));
    $this->artisan('announcements:publish')->assertSuccessful();
    $this->artisan('announcements:publish')->assertSuccessful();
    expect(AnnouncementNotification::count())->toBe(2);
    $this->getJson('/api/v1/dashboard')->assertJsonPath('data.announcements.0.title', 'Rapat tim');
    $this->getJson('/api/v1/notifications')->assertJsonPath('unreadCount', 1)->assertJsonCount(1, 'data');
});

it('publishes immediately and allows changing or cancelling only unpublished schedules', function () {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->post('/admin/announcements', announcementPayload(['publish_at' => null]))->assertSessionHasNoErrors();
    $published = Announcement::sole();
    expect($published->published_at)->not->toBeNull();
    $this->put('/admin/announcements/'.$published->id, announcementPayload())->assertConflict();
    $this->delete('/admin/announcements/'.$published->id)->assertConflict();
    $this->post('/admin/announcements', announcementPayload());
    $scheduled = Announcement::latest('id')->first();
    $this->put('/admin/announcements/'.$scheduled->id, announcementPayload(['title' => 'Judul baru', 'publish_at' => '2026-12-09T10:30']))->assertSessionHasNoErrors();
    expect($scheduled->fresh()->title)->toBe('Judul baru')->and($scheduled->fresh()->publish_at->format('H:i'))->toBe('03:30');
    $this->delete('/admin/announcements/'.$scheduled->id)->assertRedirect('/admin/announcements');
    expect(Announcement::find($scheduled->id))->toBeNull();
    expect(AnnouncementNotification::count())->toBe(1);
});

it('validates announcement content and schedules', function (array $changes, string $field) {
    $admin = User::factory()->create()->assignRole('admin');
    $this->actingAs($admin)->post('/admin/announcements', announcementPayload($changes))->assertSessionHasErrors($field);
    expect(Announcement::count())->toBe(0);
})->with([
    [['title' => ' '], 'title'], [['title' => str_repeat('a', 151)], 'title'],
    [['body' => ''], 'body'], [['body' => str_repeat('a', 10001)], 'body'],
    [['category' => ''], 'category'], [['publish_at' => '2026-02-30T10:00'], 'publish_at'],
    [['publish_at' => '2026-12-08T09:00Z'], 'publish_at'],
]);

it('keeps read state per user and denies access to another users notifications', function () {
    $alice = User::factory()->create();
    $bob = User::factory()->create();
    publishedAnnouncement();
    $own = AnnouncementNotification::where('user_id', $alice->id)->sole();
    $other = AnnouncementNotification::where('user_id', $bob->id)->sole();
    $this->getJson('/api/v1/notifications')->assertUnauthorized();
    $this->getJson('/api/v1/announcements')->assertUnauthorized();
    Sanctum::actingAs($alice);
    $this->getJson('/api/v1/notifications/'.$other->id)->assertNotFound();
    $this->patchJson('/api/v1/notifications/'.$other->id.'/read')->assertNotFound();
    $this->getJson('/api/v1/notifications/'.$own->id)->assertOk()->assertJsonPath('data.announcement.title', 'Rapat tim');
    $this->patchJson('/api/v1/notifications/'.$own->id.'/read')->assertNoContent();
    $readAt = $own->fresh()->read_at;
    $this->travel(1)->minutes();
    $this->patchJson('/api/v1/notifications/'.$own->id.'/read')->assertNoContent();
    expect($own->fresh()->read_at->equalTo($readAt))->toBeTrue()->and($other->fresh()->read_at)->toBeNull();
    publishedAnnouncement();
    $this->patchJson('/api/v1/notifications/read-all')->assertNoContent();
    $this->getJson('/api/v1/notifications')->assertJsonPath('unreadCount', 0);
    expect(AnnouncementNotification::where('user_id', $bob->id)->whereNull('read_at')->count())->toBe(2);
});

it('paginates notifications and announcements without exposing future announcements', function () {
    $user = User::factory()->create();
    for ($i = 0; $i < 21; $i++) {
        publishedAnnouncement();
    }
    Announcement::create([...announcementPayload(), 'publish_at' => now('UTC')->addDay()]);
    Sanctum::actingAs($user);
    $this->getJson('/api/v1/notifications')->assertJsonCount(20, 'data')->assertJsonPath('last_page', 2)->assertJsonPath('unreadCount', 21);
    $this->getJson('/api/v1/notifications?page=2')->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/announcements')->assertJsonCount(20, 'data')->assertJsonPath('meta.total', 21);
    $this->getJson('/api/v1/announcements?page=2')->assertJsonCount(1, 'data');
});

it('registers an android push token for the authenticated session and removes it at logout', function () {
    $user = User::factory()->create();
    $session = $user->createToken('android')->plainTextToken;
    $this->withToken($session)->postJson('/api/v1/push-devices', ['token' => 'bad-token'])->assertUnprocessable();
    $this->postJson('/api/v1/push-devices', ['token' => 'ExponentPushToken[test-device]'])->assertNoContent();
    $this->postJson('/api/v1/push-devices', ['token' => 'ExponentPushToken[test-device]'])->assertNoContent();
    expect(PushDevice::count())->toBe(1)->and(PushDevice::sole()->user_id)->toBe($user->id);
    $this->postJson('/api/v1/auth/logout')->assertNoContent();
    expect(PushDevice::count())->toBe(0);
});

it('sends a push once per device and checks delivery receipts', function () {
    $user = User::factory()->create();
    announcementDevice($user);
    Http::fake([
        'exp.host/--/api/v2/push/send' => Http::response(['data' => ['status' => 'ok', 'id' => 'ticket-123']]),
        'exp.host/--/api/v2/push/getReceipts' => Http::response(['data' => ['ticket-123' => ['status' => 'ok']]]),
    ]);
    $item = publishedAnnouncement();
    $this->artisan('announcements:publish')->assertSuccessful();
    $this->artisan('announcements:publish')->assertSuccessful();
    expect(AnnouncementPush::sole()->status)->toBe('accepted');
    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request['to'] === 'ExponentPushToken[test-device]' && $request['title'] === $item->title && $request['data']['notificationId'] === (string) AnnouncementNotification::sole()->id && $request['channelId'] === 'announcements');
    $this->travel(15)->minutes();
    $this->artisan('announcements:receipts')->assertSuccessful();
    expect(AnnouncementPush::sole()->status)->toBe('delivered');
});

it('retries transient push failures with backoff without duplicating the in-app inbox', function () {
    $user = User::factory()->create();
    announcementDevice($user);
    Http::fakeSequence()->pushStatus(503)->push(['data' => ['status' => 'ok', 'id' => 'retry-ticket']]);
    publishedAnnouncement();
    $this->artisan('announcements:publish')->assertSuccessful();
    $this->artisan('announcements:publish')->assertSuccessful();
    expect(AnnouncementPush::sole()->status)->toBe('pending');
    Http::assertSentCount(1);
    $this->travel(1)->minutes();
    $this->artisan('announcements:publish')->assertSuccessful();
    expect(AnnouncementPush::sole()->status)->toBe('accepted')->and(AnnouncementNotification::count())->toBe(1);
    Http::assertSentCount(2);
});

it('removes unregistered devices when expo rejects a push', function () {
    $user = User::factory()->create();
    announcementDevice($user);
    Http::fake(['*' => Http::response(['data' => ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']]])]);
    publishedAnnouncement();
    $this->artisan('announcements:publish')->assertSuccessful();
    expect(PushDevice::count())->toBe(0)->and(AnnouncementNotification::count())->toBe(1);
});

it('removes invalid devices reported by receipts without deleting the in-app notification', function () {
    $user = User::factory()->create();
    announcementDevice($user);
    Http::fakeSequence()->push(['data' => ['status' => 'ok', 'id' => 'receipt-token']])
        ->push(['data' => ['receipt-token' => ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']]]]);
    publishedAnnouncement();
    $this->artisan('announcements:publish')->assertSuccessful();
    $this->travel(15)->minutes();
    $this->artisan('announcements:receipts')->assertSuccessful();
    expect(PushDevice::count())->toBe(0)->and(AnnouncementNotification::count())->toBe(1);
});

it('does not send old users pending pushes after a device changes accounts', function () {
    $alice = User::factory()->create();
    $bob = User::factory()->create();
    $device = announcementDevice($alice);
    publishedAnnouncement();
    $session = $bob->createToken('android');
    $device->update(['user_id' => $bob->id, 'personal_access_token_id' => $session->accessToken->id]);
    app(ExpoPush::class)->send(AnnouncementPush::sole()->id);
    Http::assertNothingSent();
    expect(AnnouncementPush::sole()->status)->toBe('failed');
});

it('excludes expired sessions from push delivery while keeping their app notifications', function () {
    $user = User::factory()->create();
    $device = announcementDevice($user);
    $user->tokens()->whereKey($device->personal_access_token_id)->update(['expires_at' => now()->subMinute()]);
    publishedAnnouncement();
    expect(AnnouncementPush::count())->toBe(0)->and(AnnouncementNotification::count())->toBe(1);
});
