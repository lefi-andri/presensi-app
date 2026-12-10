<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AnnouncementNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function announcements()
    {
        $page = Announcement::whereNotNull('published_at')->orderByDesc('publish_at')->orderByDesc('id')->paginate(20);

        return response()->json(['data' => $page->getCollection()->map->mobileData(), 'meta' => [
            'current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total(),
        ]]);
    }

    public function index(Request $request)
    {
        $query = AnnouncementNotification::where('user_id', $request->user()->id);
        $unread = (clone $query)->whereNull('read_at')->count();

        return response()->json([
            ...$query->with('announcement')->orderByDesc('id')->paginate(20)->through(fn ($item) => [
                'id' => (string) $item->id, 'readAt' => $item->read_at?->toIso8601String(),
                'announcement' => $item->announcement->mobileData(),
            ])->toArray(),
            'unreadCount' => $unread,
        ]);
    }

    public function read(Request $request, int $notification)
    {
        $item = AnnouncementNotification::where('user_id', $request->user()->id)->findOrFail($notification);
        // A second tap preserves the original read timestamp.
        AnnouncementNotification::whereKey($item->id)->whereNull('read_at')->update(['read_at' => now('UTC')]);

        return response()->noContent();
    }

    public function show(Request $request, int $notification)
    {
        $item = AnnouncementNotification::with('announcement')->where('user_id', $request->user()->id)->findOrFail($notification);

        return response()->json(['data' => [
            'id' => (string) $item->id, 'readAt' => $item->read_at?->toIso8601String(),
            'announcement' => $item->announcement->mobileData(),
        ]]);
    }

    public function readAll(Request $request)
    {
        AnnouncementNotification::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now('UTC')]);

        return response()->noContent();
    }
}
