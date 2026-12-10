import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/metronic/card';
import { cn } from '@/lib/utils';

const dateLabel = (date, options = { dateStyle: 'full' }) => new Date(`${date}T12:00:00+07:00`).toLocaleDateString('id-ID', { ...options, timeZone: 'Asia/Jakarta' });
export default function WorkSchedule({ schedule }) {
    return <Calendar key={schedule.month} schedule={schedule} />;
}
function Calendar({ schedule }) {
    const { today, month, days, settings } = schedule;
    const [selected, setSelected] = useState(days.find(day => day.date === today) ?? days[0]);
    const [loading, setLoading] = useState(false);
    const leading = (new Date(`${month}-01T12:00:00+07:00`).getUTCDay() + 6) % 7;
    const nationalDays = days.filter(day => day.nationalHoliday);
    function navigate(offset) {
        const date = new Date(`${month}-01T12:00:00Z`);
        date.setUTCMonth(date.getUTCMonth() + offset);
        setLoading(true);
        router.get(route('work-schedule.index'), { month: date.toISOString().slice(0, 7) }, { preserveScroll: true, onFinish: () => setLoading(false) });
    }
    return <AuthenticatedLayout header={<div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Jadwal Kerja</h1><p className="mt-1 text-sm text-muted-foreground">Jadwal kantor dan hari libur · Semua waktu dalam WIB</p></div><Button variant="outline" asChild><Link href={route('requests.index')}>Kembali ke Pengajuan</Link></Button></div>}>
        <Head title="Jadwal Kerja" />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
            <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>{dateLabel(`${month}-01`, { month: 'long', year: 'numeric' })}</CardTitle><div className="flex gap-2"><Button variant="outline" mode="icon" aria-label="Bulan sebelumnya" disabled={loading} onClick={() => navigate(-1)}><ChevronLeft /></Button><Button variant="outline" mode="icon" aria-label="Bulan berikutnya" disabled={loading} onClick={() => navigate(1)}><ChevronRight /></Button></div></CardHeader><CardContent>
                <div className="grid grid-cols-7 gap-1 sm:gap-2">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(day => <div key={day} className="pb-3 text-center text-xs text-muted-foreground">{day}</div>)}{Array.from({ length: leading }, (_, index) => <div key={`blank-${index}`} />)}{days.map(day => <button key={day.date} title={day.nationalHoliday ?? undefined} aria-label={`${dateLabel(day.date)}, ${day.requestType || (day.isWorkDay ? 'Hari kerja' : 'Hari libur')}${day.nationalHoliday ? `, Libur nasional: ${day.nationalHoliday}` : ''}`} aria-pressed={day.date === selected.date} onClick={() => setSelected(day)} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border p-1 text-sm sm:min-h-24', day.isWorkDay ? 'bg-primary/5' : 'bg-muted text-muted-foreground', day.nationalHoliday && 'border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300', day.date === today && 'border-primary', day.date === selected.date && 'bg-primary text-primary-foreground')}><span>{Number(day.date.slice(-2))}</span><span className="flex gap-1">{day.requestType && <span className="size-1.5 rounded-full bg-blue-500" aria-hidden="true" />}{day.nationalHoliday && <span className="size-1.5 rounded-full bg-rose-500 ring-1 ring-white" aria-hidden="true" />}</span>{day.nationalHoliday && <span className="hidden text-[10px] sm:block">Libur nasional</span>}</button>)}</div>
                <div className="mt-5 flex flex-wrap gap-3 text-xs text-muted-foreground"><Badge variant="primary">Hari kerja</Badge><Badge variant="secondary">Libur kantor</Badge><span className="text-rose-600">● Libur nasional</span><span className="text-blue-600">● Pengajuan disetujui</span></div>
                <div className="mt-5 space-y-2 border-t pt-4"><h3 className="text-sm font-semibold">Libur nasional bulan ini</h3>{nationalDays.length ? nationalDays.map(day => <button key={day.date} onClick={() => setSelected(day)} className="block w-full rounded-lg bg-rose-50 p-3 text-left text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-300"><span className="font-medium">{dateLabel(day.date, { day: 'numeric', month: 'long' })}</span> — {day.nationalHoliday}</button>) : <p className="text-sm text-muted-foreground">Tidak ada data libur nasional pada bulan ini.</p>}{schedule.nationalHolidaySource?.url && <a href={schedule.nationalHolidaySource.url} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-primary underline">{schedule.nationalHolidaySource.official ? 'Sumber: Kemenko PMK' : 'Sumber referensi kalender nasional'}</a>}</div>
            </CardContent></Card>
            <Card><CardHeader><CardTitle>Detail jadwal</CardTitle></CardHeader><CardContent className="space-y-5"><p>{dateLabel(selected.date)}</p><Badge variant={selected.isWorkDay ? 'primary' : 'secondary'}>{selected.requestType || (selected.isWorkDay ? 'Hari kerja' : 'Hari libur')}</Badge>
                {selected.nationalHoliday && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800 dark:bg-rose-950/30 dark:text-rose-300">Libur nasional: {selected.nationalHoliday}</p>}
                <div className="flex items-start gap-3"><Clock className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Jam kerja kantor</p><p className="mt-1 font-semibold">{selected.isWorkDay ? `${settings.startTime}–${settings.endTime} WIB` : 'Tidak ada jadwal kerja'}</p></div></div>
                <div className="flex items-start gap-3"><MapPin className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Kantor</p><p className="mt-1 font-semibold">{settings.office}</p><p className="text-sm text-muted-foreground">{settings.company}</p></div></div>
                <div className="flex items-start gap-3"><CalendarDays className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Hari kerja rutin</p><p className="mt-1 text-sm">{settings.workDays.map(day => ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'][day - 1]).join(', ')}</p></div></div>
                {selected.requestType && <p className="rounded-lg bg-muted p-3 text-sm">Pengajuan {selected.requestType.toLowerCase()} Anda sudah disetujui untuk tanggal ini.</p>}
                <p className="text-xs leading-5 text-muted-foreground">Jadwal dan hari libur mengikuti pengaturan kantor oleh admin.</p>
            </CardContent></Card>
        </div>
    </AuthenticatedLayout>;
}
