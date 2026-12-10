import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { CalendarClock, Megaphone, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import Pagination from '@/Components/Pagination';
import { DateTimePicker } from '@/Components/DatePicker';
import { Button } from '@/Components/metronic/button';
import { Input } from '@/Components/metronic/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/metronic/card';
import { Badge } from '@/Components/metronic/badge';
import { Textarea } from '@/Components/ui/textarea';

const empty = { title: '', category: 'Pengumuman', body: '', publish_at: '' };
const dateLabel = value => new Date(`${value}:00+07:00`).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' });

export default function Announcements({ announcements }) {
    const form = useForm(empty);
    const [editing, setEditing] = useState(null);
    const [cancelling, setCancelling] = useState(null);
    const [deleting, setDeleting] = useState(false);
    function reset() { setEditing(null); form.setData(empty); form.clearErrors(); }
    function submit(event) {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: reset };
        if (editing) form.put(route('admin.announcements.update', editing), options);
        else form.post(route('admin.announcements.store'), options);
    }
    function edit(item) {
        setEditing(item.id);
        form.setData({ title: item.title, category: item.category, body: item.body, publish_at: item.publish_at });
        form.clearErrors();
        document.getElementById('announcement-title')?.focus();
        document.getElementById('announcement-form')?.scrollIntoView({ behavior: 'smooth' });
    }
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Pengumuman</h1><p className="mt-1 text-sm text-muted-foreground">Bagikan informasi kepada seluruh pengguna melalui aplikasi dan push Android.</p></div>}>
        <Head title="Pengumuman" />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,1fr)_minmax(0,1.5fr)]">
            <Card id="announcement-form">
                <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="size-5" />{editing ? 'Ubah jadwal pengumuman' : 'Buat pengumuman'}</CardTitle></CardHeader>
                <CardContent>
                    <form onSubmit={submit} className="space-y-5">
                        <fieldset disabled={form.processing} className="space-y-5">
                            <div className="space-y-2"><label htmlFor="announcement-title" className="text-sm font-medium">Judul</label><Input id="announcement-title" value={form.data.title} onChange={e => form.setData('title', e.target.value)} maxLength={150} required /><InputError message={form.errors.title} /></div>
                            <div className="space-y-2"><label htmlFor="announcement-category" className="text-sm font-medium">Kategori</label><Input id="announcement-category" value={form.data.category} onChange={e => form.setData('category', e.target.value)} maxLength={50} required /><InputError message={form.errors.category} /></div>
                            <div className="space-y-2"><label htmlFor="announcement-body" className="text-sm font-medium">Isi pengumuman</label><Textarea id="announcement-body" value={form.data.body} onChange={e => form.setData('body', e.target.value)} rows={7} maxLength={10000} required /><InputError message={form.errors.body} /></div>
                            <div className="space-y-2"><label htmlFor="announcement-time" className="flex items-center gap-2 text-sm font-medium"><CalendarClock className="size-4" />Tanggal dan jam tayang (WIB)</label><DateTimePicker id="announcement-time" value={form.data.publish_at} disabled={form.processing} onChange={value => form.setData('publish_at', value)} /><InputError message={form.errors.publish_at} /><p className="text-xs leading-5 text-muted-foreground">Kosongkan tanggal untuk tayang sekarang. Pilih jam setelah memilih tanggal. Jadwal yang sudah lewat juga akan langsung tayang. Pengumuman terjadwal diproses setiap menit.</p></div>
                            <div role="status" className="rounded-lg bg-muted p-3 text-sm">{form.data.publish_at ? `Tayang ${dateLabel(form.data.publish_at)} WIB` : 'Tayang segera setelah disimpan'}. Setelah tayang, isi dan jadwal tidak dapat diubah. Push memerlukan izin notifikasi pengguna.</div>
                            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={form.processing}>{editing ? <Save /> : <Plus />}{form.processing ? 'Menyimpan…' : editing ? 'Simpan perubahan' : form.data.publish_at ? 'Simpan pengumuman' : 'Tayangkan sekarang'}</Button>{editing && <Button type="button" variant="outline" onClick={reset}><X />Batal mengubah</Button>}</div>
                        </fieldset>
                    </form>
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Daftar pengumuman <span className="text-muted-foreground">({announcements.total})</span></CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    {announcements.data.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Belum ada pengumuman. Buat pengumuman pertama melalui formulir.</p>}
                    {announcements.data.map(item => <article key={item.id} className="space-y-3 rounded-xl border p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2"><Badge variant={item.published ? 'primary' : 'secondary'}>{item.published ? 'Sudah tayang' : 'Terjadwal'}</Badge><span className="text-xs text-muted-foreground">{item.category}</span></div>
                        <h2 className="break-words font-semibold">{item.title}</h2>
                        <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.body}</p>
                        <p className="text-xs text-muted-foreground">{dateLabel(item.publish_at)} WIB</p>
                        {item.published ? <p className="text-xs text-muted-foreground">{item.recipients} penerima di aplikasi · {item.read} sudah membaca</p> : <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => edit(item)} disabled={form.processing}><Pencil />Ubah</Button><Button variant="outline" size="sm" onClick={() => setCancelling(item.id)} disabled={deleting}><Trash2 />Batalkan jadwal</Button></div>}
                        {cancelling === item.id && <div role="alert" className="space-y-3 rounded-lg border border-destructive/30 p-3 text-sm"><p>Batalkan jadwal “{item.title}”? Pengumuman akan dihapus sebelum tayang.</p><div className="flex gap-2"><Button variant="destructive" size="sm" disabled={deleting} onClick={() => { setDeleting(true); router.delete(route('admin.announcements.destroy', item.id), { preserveScroll: true, onSuccess: () => { setCancelling(null); if (editing === item.id) reset(); }, onFinish: () => setDeleting(false) }); }}>Ya, batalkan</Button><Button variant="outline" size="sm" disabled={deleting} onClick={() => setCancelling(null)}>Kembali</Button></div></div>}
                    </article>)}
                </CardContent>
                <Pagination data={announcements} />
            </Card>
        </div>
    </AuthenticatedLayout>;
}
