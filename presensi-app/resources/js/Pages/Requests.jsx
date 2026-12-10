import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { BriefcaseBusiness, CalendarDays, ClipboardList, HeartPulse, Leaf } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import Pagination from '@/Components/Pagination';
import DatePicker from '@/Components/DatePicker';
import { Button } from '@/Components/metronic/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/metronic/card';
import { Badge } from '@/Components/metronic/badge';
import { Textarea } from '@/Components/ui/textarea';
import { cn } from '@/lib/utils';

const statusLabels = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak', cancelled: 'Dibatalkan' };
const categories = [
    { title: 'Ajukan Cuti', description: 'Rencanakan cuti tahunan Anda.', icon: Leaf, types: ['Cuti tahunan'] },
    { title: 'Izin & Sakit', description: 'Sampaikan izin pribadi atau kondisi sakit.', icon: HeartPulse, types: ['Izin pribadi', 'Izin sakit'] },
    { title: 'Dinas Luar', description: 'Ajukan tugas dan keperluan di luar kantor.', icon: BriefcaseBusiness, types: ['Dinas luar'] },
    { title: 'WFH & WFA', description: 'Ajukan persetujuan bekerja dari rumah atau lokasi lain.', icon: CalendarDays, types: ['Work from home', 'Work from anywhere'] },
];
const dateLabel = date => new Date(`${date}T12:00:00+07:00`).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export function ReviewCard({ item }) {
    const form = useForm({ status: 'approved', review_note: '' });
    function decide(status) {
        if (form.processing) return;
        form.transform(data => ({ ...data, status }));
        form.patch(route('requests.review', item.id), { preserveScroll: true });
    }
    return <article className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{item.user?.name}</h3><Badge variant="secondary">{item.type}</Badge></div>
        <p className="text-sm text-muted-foreground">{dateLabel(item.date)}</p><p className="whitespace-pre-wrap break-words text-sm">{item.reason}</p>
        <label htmlFor={`review-${item.id}`} className="block text-sm font-medium">Catatan keputusan (opsional)</label>
        <Textarea id={`review-${item.id}`} value={form.data.review_note} maxLength={500} rows={2} disabled={form.processing} onChange={e => form.setData('review_note', e.target.value)} />
        <InputError message={form.errors.review_note || form.errors.status || form.errors.request} />
        <div className="flex gap-2"><Button disabled={form.processing} onClick={() => decide('approved')}>Setujui</Button><Button variant="outline" disabled={form.processing} onClick={() => decide('rejected')}>Tolak</Button></div>
    </article>;
}

function HistoryCard({ item }) {
    const form = useForm({});
    const [confirm, setConfirm] = useState(false);
    return <article className="space-y-2 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{item.type}</h3><Badge variant={item.status === 'approved' ? 'primary' : 'secondary'}>{statusLabels[item.status]}</Badge></div>
        <p className="text-sm text-muted-foreground">{dateLabel(item.date)}</p><p className="whitespace-pre-wrap break-words text-sm">{item.reason}</p>
        {item.reviewer && <p className="text-xs text-muted-foreground">Diproses oleh {item.reviewer.name}</p>}
        {item.reviewNote && <p className="whitespace-pre-wrap break-words rounded-lg bg-muted p-3 text-sm">Catatan: {item.reviewNote}</p>}
        {item.status === 'pending' && (confirm ? <div className="space-y-2 pt-2"><p className="text-sm">Batalkan pengajuan ini?</p><div className="flex gap-2"><Button variant="destructive" size="sm" disabled={form.processing} onClick={() => form.delete(route('requests.destroy', item.id), { preserveScroll: true, onSuccess: () => setConfirm(false) })}>Ya, batalkan</Button><Button variant="outline" size="sm" disabled={form.processing} onClick={() => setConfirm(false)}>Kembali</Button></div></div> : <Button variant="outline" size="sm" onClick={() => setConfirm(true)}>Batalkan pengajuan</Button>)}
        <InputError message={form.errors.request} />
    </article>;
}

export default function Requests({ requests, reviews, types, filters, canReview, today, settings }) {
    const { errors } = usePage().props;
    const [category, setCategory] = useState(0);
    const form = useForm({ type: 'Cuti tahunan', date: today, reason: '' });
    const chosen = categories[category];
    function choose(index) { setCategory(index); form.setData('type', categories[index].types[0]); form.clearErrors(); }
    function filter(key, value) { router.get(route('requests.index'), { ...filters, [key]: value || undefined }, { preserveState: true, preserveScroll: true }); }
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Pengajuan</h1><p className="mt-1 text-sm text-muted-foreground">Kelola cuti, izin, sakit, dinas luar, WFH/WFA, dan lihat jadwal kerja kantor.</p></div>}>
        <Head title="Pengajuan" />
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {categories.map(({ title, description, icon: Icon }, index) => <button key={title} type="button" disabled={form.processing} aria-pressed={category === index} onClick={() => choose(index)} className={cn('rounded-xl border bg-background p-5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60', category === index && 'border-primary bg-primary/5')}><Icon className="mb-3 size-6 text-primary" /><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></button>)}
            <Link href={route('work-schedule.index')} className="rounded-xl border bg-background p-5 transition-colors hover:border-primary"><CalendarDays className="mb-3 size-6 text-primary" /><h2 className="font-semibold">Jadwal Kerja</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Lihat jam kerja dan kalender libur kantor.</p></Link>
        </div>
        {errors.request && <div role="alert" className="mb-5 rounded-lg border border-destructive/30 p-4 text-sm text-destructive">{errors.request}</div>}
        <div className="grid items-start gap-6 xl:grid-cols-2">
            <Card><CardHeader><CardTitle>{chosen.title}</CardTitle></CardHeader><CardContent>
                <form onSubmit={event => { event.preventDefault(); form.post(route('requests.store'), { preserveScroll: true, onSuccess: () => form.reset('reason') }); }}>
                    <fieldset disabled={form.processing} className="space-y-5">
                        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Setiap pengajuan berlaku untuk satu hari kerja dan memerlukan persetujuan admin atau manager.</p>
                        {chosen.types.length > 1 && <div className="space-y-2"><label htmlFor="request-type" className="text-sm font-medium">{category === 3 ? 'Mode kerja' : 'Jenis izin'}</label><select id="request-type" value={form.data.type} onChange={e => form.setData('type', e.target.value)} className={selectClass}>{chosen.types.map(type => <option key={type}>{type}</option>)}</select></div>}
                        <InputError message={form.errors.type} />
                        <div className="space-y-2"><label htmlFor="request-date" className="text-sm font-medium">Tanggal {category === 0 ? 'cuti' : category === 1 ? 'izin / sakit' : category === 3 ? 'WFH / WFA' : 'dinas luar'}</label><DatePicker id="request-date" label="Tanggal pengajuan" min={today} workDays={settings.workDays} holidays={settings.holidays} disabled={form.processing} required value={form.data.date} onChange={date => form.setData('date', date)} /><InputError message={form.errors.date} /></div>
                        <div className="space-y-2"><label htmlFor="request-reason" className="text-sm font-medium">{category === 2 ? 'Tujuan dan keperluan dinas' : category === 3 ? 'Lokasi dan rencana kerja' : 'Alasan pengajuan'}</label><Textarea id="request-reason" rows={5} minLength={10} maxLength={500} required value={form.data.reason} onChange={e => form.setData('reason', e.target.value)} placeholder={category === 2 ? 'Tuliskan lokasi tujuan dan keperluan dinas Anda.' : category === 3 ? 'Tuliskan lokasi, alasan, dan rencana pekerjaan Anda.' : 'Jelaskan alasan pengajuan Anda.'} /><p className="text-xs text-muted-foreground">10–500 karakter · {form.data.reason.length}/500</p><InputError message={form.errors.reason} /></div>
                        {category === 3 && <p className="rounded-lg bg-primary/5 p-3 text-sm">Setelah disetujui untuk tanggal tersebut, pilih WFH/WFA saat presensi di mobile. GPS dan selfie tetap wajib; radius kantor berlaku untuk WFO.</p>}
                        <Button type="submit" disabled={form.processing}><ClipboardList />{form.processing ? 'Mengirim…' : 'Kirim pengajuan'}</Button>
                    </fieldset>
                </form>
                <p className="mt-5 text-xs text-muted-foreground">{settings.office} · {settings.startTime}–{settings.endTime} WIB. Hari libur mengikuti pengaturan kantor.</p>
            </CardContent></Card>
            <Card><CardHeader><CardTitle>Riwayat pengajuan <span className="text-muted-foreground">({requests.total})</span></CardTitle></CardHeader><CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><label htmlFor="filter-type" className="text-xs text-muted-foreground">Jenis pengajuan</label><select id="filter-type" value={filters.type ?? ''} onChange={e => filter('type', e.target.value)} className={selectClass}><option value="">Semua jenis</option>{types.map(type => <option key={type}>{type}</option>)}</select></div><div className="space-y-1"><label htmlFor="filter-status" className="text-xs text-muted-foreground">Status</label><select id="filter-status" value={filters.status ?? ''} onChange={e => filter('status', e.target.value)} className={selectClass}><option value="">Semua status</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
                {requests.data.length ? requests.data.map(item => <HistoryCard key={item.id} item={item} />) : <p className="py-10 text-center text-sm text-muted-foreground">Belum ada pengajuan yang sesuai.</p>}
            </CardContent><Pagination data={requests} /></Card>
        </div>
        {canReview && <Card className="mt-6"><CardHeader><CardTitle>Persetujuan pengajuan tim <span className="text-muted-foreground">({reviews.total})</span></CardTitle></CardHeader><CardContent><p className="mb-4 text-sm text-muted-foreground">Proses pengajuan pegawai lain. Pengajuan Anda sendiri harus diproses admin atau manager lain.</p><div className="grid items-start gap-4 md:grid-cols-2">{reviews.data.map(item => <ReviewCard key={item.id} item={item} />)}</div>{!reviews.data.length && <p className="py-6 text-sm text-muted-foreground">Tidak ada pengajuan yang menunggu persetujuan.</p>}</CardContent><Pagination data={reviews} /></Card>}
    </AuthenticatedLayout>;
}
