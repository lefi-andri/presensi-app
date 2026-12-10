<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use App\Models\AnnouncementNotification;
use App\Services\PublishAnnouncement;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class AnnouncementController extends Controller
{
    public function index()
    {
        return Inertia::render('Admin/Announcements', [
            'announcements' => Announcement::orderByDesc('id')->paginate(15)->through(fn ($item) => [
                'id' => $item->id, 'title' => $item->title, 'category' => $item->category, 'body' => $item->body,
                'publish_at' => $item->publish_at->timezone('Asia/Jakarta')->format('Y-m-d\TH:i'),
                'published' => $item->published_at !== null,
                'recipients' => AnnouncementNotification::where('announcement_id', $item->id)->count(),
                'read' => AnnouncementNotification::where('announcement_id', $item->id)->whereNotNull('read_at')->count(),
            ]),
        ]);
    }

    private function data(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'category' => ['required', 'string', 'max:50'],
            'body' => ['required', 'string', 'max:10000'],
            'publish_at' => ['nullable', 'date_format:Y-m-d\TH:i'],
        ]);
        $data['publish_at'] = empty($data['publish_at']) ? now('UTC') : CarbonImmutable::createFromFormat('!Y-m-d\TH:i', $data['publish_at'], 'Asia/Jakarta')->utc();

        return $data;
    }

    public function store(Request $request, PublishAnnouncement $publisher)
    {
        $announcement = DB::transaction(function () use ($request) {
            $announcement = Announcement::create([...$this->data($request), 'created_by' => $request->user()->id]);
            activity('announcements')->causedBy($request->user())->performedOn($announcement)->event('created')->log('Membuat pengumuman');

            return $announcement;
        });
        $publisher->publish($announcement->id);

        return to_route('admin.announcements.index')->with('success', 'Pengumuman disimpan. Pengumuman yang jatuh tempo ditayangkan dan push diproses oleh scheduler.');
    }

    public function update(Request $request, Announcement $announcement, PublishAnnouncement $publisher)
    {
        $data = $this->data($request);
        DB::transaction(function () use ($announcement, $data, $request) {
            $item = Announcement::lockForUpdate()->findOrFail($announcement->id);
            abort_if($item->published_at !== null, 409, 'Pengumuman yang sudah tayang tidak dapat diubah.');
            $item->update($data);
            activity('announcements')->causedBy($request->user())->performedOn($item)->event('updated')->log('Mengubah pengumuman terjadwal');
        });
        $publisher->publish($announcement->id);

        return to_route('admin.announcements.index')->with('success', 'Pengumuman diperbarui.');
    }

    public function destroy(Request $request, Announcement $announcement)
    {
        DB::transaction(function () use ($announcement, $request) {
            $item = Announcement::lockForUpdate()->findOrFail($announcement->id);
            abort_if($item->published_at !== null, 409, 'Pengumuman yang sudah tayang tidak dapat dibatalkan.');
            activity('announcements')->causedBy($request->user())->performedOn($item)->event('cancelled')->log('Membatalkan pengumuman terjadwal');
            $item->delete();
        });

        return to_route('admin.announcements.index')->with('success', 'Jadwal pengumuman dibatalkan.');
    }
}
