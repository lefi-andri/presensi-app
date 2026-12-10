import { Head, router } from '@inertiajs/react';
import { createContext, useContext, useState } from 'react';
import { DayButton, DayPicker, TZDate } from '@daypicker/react';
import { id } from '@daypicker/react/locale';
import { CalendarDays, Camera, RefreshCw } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/metronic/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/Components/metronic/table';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';
import Pagination from '@/Components/Pagination';
import { indonesiaHolidays } from '@/lib/holiday-calendar';
import '@daypicker/react/style.css';
import '@/Components/holiday-calendar.css';
import './attendances.css';

const CalendarCounts = createContext({});
const CalendarHolidays = createContext({});
const workModeLabels = { wfo: 'Work from Office', wfh: 'Work from Home', wfa: 'Work from Anywhere' };
const dateKey = date => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const calendarDate = value => {
    const [year, month, day] = value.split('-').map(Number);
    return new TZDate(year, month - 1, day, 12, 0, 0, 'Asia/Jakarta');
};

function AttendanceDayButton(props) {
    const counts = useContext(CalendarCounts);
    const count = counts[dateKey(props.day.date)]?.total ?? 0;
    const holiday = useContext(CalendarHolidays)[dateKey(props.day.date)];
    return <DayButton {...props} title={holiday} aria-label={`${props['aria-label'] ?? dateKey(props.day.date)}, ${count} presensi${holiday ? `, Libur nasional: ${holiday}` : ''}`}>
        <span>{props.children}</span>
        {count > 0 && <span className="attendance-day-count" aria-hidden="true">{count}</span>}
    </DayButton>;
}

export default function Attendances({ date, today, timezone, calendar, summary, attendances, workModeFilter }) {
    const [loading, setLoading] = useState(false);
    const selected = calendarDate(date);
    const title = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: timezone }).format(selected);
    const nationalDays = indonesiaHolidays(selected.getFullYear());
    const nationalNames = Object.fromEntries(nationalDays.map(item => [item.date, item.name]));

    function selectDate(value, mode = workModeFilter) {
        router.get(route('admin.attendances.index'), { date: value, work_mode: mode || undefined }, {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    }

    return <AuthenticatedLayout header={<div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Presensi</h1><p className="mt-1 text-sm text-muted-foreground">Pilih tanggal untuk melihat hasil presensi seluruh karyawan.</p></div>
        <div className="flex flex-wrap items-center gap-3"><label htmlFor="attendance-work-mode" className="text-sm">Mode kerja</label><select id="attendance-work-mode" value={workModeFilter ?? ''} disabled={loading} onChange={event => selectDate(date, event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Semua mode</option>{Object.entries(workModeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><Button variant="outline" disabled={loading} onClick={() => selectDate(date)}><RefreshCw className={loading ? 'animate-spin' : ''} />Perbarui</Button></div>
    </div>}>
        <Head title="Hasil Presensi" />
        <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]" aria-busy={loading}>
            <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-primary" />Kalender presensi</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    <CalendarCounts.Provider value={calendar}>
                    <CalendarHolidays.Provider value={nationalNames}>
                        <div className="overflow-x-auto">
                        <DayPicker className="holiday-calendar attendance-calendar" mode="single" required locale={id} timeZone={timezone} weekStartsOn={1}
                            month={selected} selected={selected} today={calendarDate(today)}
                            onSelect={value => { if (value) selectDate(dateKey(value)); }}
                            onMonthChange={value => selectDate(dateKey(new TZDate(value.getFullYear(), value.getMonth(), 1, 12, 0, 0, timezone)))}
                            startMonth={calendarDate('2000-01-01')} endMonth={calendarDate('2100-12-31')}
                            captionLayout="dropdown" navLayout="after" disabled={loading} disableNavigation={loading}
                            modifiers={{ national: nationalDays.map(item => calendarDate(item.date)) }} modifiersClassNames={{ national: 'national-holiday' }}
                            components={{ DayButton: AttendanceDayButton }} aria-label="Pilih tanggal hasil presensi" />
                        </div>
                    </CalendarHolidays.Provider>
                    </CalendarCounts.Provider>
                    <p className="text-xs text-rose-600">● Penanda merah: libur nasional</p>
                    {nationalNames[date] && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-300">Libur nasional: {nationalNames[date]}</p>}
                    <p className="text-xs leading-relaxed text-muted-foreground">Angka kecil pada tanggal menunjukkan jumlah karyawan yang sudah presensi. Semua jam menggunakan WIB.</p>
                    <Button variant="outline" className="w-full" disabled={loading} onClick={() => selectDate(today)}>Lihat hari ini</Button>
                </CardContent>
            </Card>
            <div className="min-w-0 space-y-5">
                <div aria-live="polite"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{loading ? 'Memuat hasil presensi...' : `${summary.total} karyawan tercatat presensi.`}</p></div>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[
                        ['Total hadir', summary.total],
                        ['Tepat waktu', summary.total - summary.late],
                        ['Terlambat', summary.late],
                        ['Sudah pulang', summary.checkedOut],
                    ].map(([label, total]) => <Card key={label}><CardContent className="space-y-2 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{total}</p></CardContent></Card>)}
                </div>
                <Card>
                    <CardHeader><CardTitle>Daftar presensi ({attendances.total})</CardTitle><Badge variant="outline">WIB</Badge></CardHeader>
                    <CardContent className="p-0">
                        <Table><TableHeader><TableRow><TableHead>Karyawan</TableHead><TableHead>Masuk</TableHead><TableHead>Pulang</TableHead><TableHead>Status</TableHead><TableHead>Selfie</TableHead></TableRow></TableHeader>
                            <TableBody>{attendances.data.map(item => <TableRow key={item.id}>
                                <TableCell><p className="font-medium">{item.user.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.user.email}</p><Badge variant="secondary" className="mt-2">{workModeLabels[item.workMode ?? 'wfo']}</Badge>{item.workRequestReason && <p className="mt-2 max-w-xs whitespace-pre-wrap break-words text-xs text-muted-foreground">Pengajuan: {item.workRequestReason}</p>}</TableCell>
                                <TableCell className="whitespace-nowrap"><span className="font-medium tabular-nums">{item.checkIn ?? '-'}</span>{item.checkInDistance !== null && <p className="mt-1 text-xs text-muted-foreground">{item.checkInDistance} m dari kantor</p>}</TableCell>
                                <TableCell className="whitespace-nowrap"><span className="font-medium tabular-nums">{item.checkOut ?? 'Belum pulang'}</span>{item.checkOutDistance !== null && <p className="mt-1 text-xs text-muted-foreground">{item.checkOutDistance} m dari kantor</p>}</TableCell>
                                <TableCell><Badge variant={item.late ? 'warning' : 'success'} appearance="light">{item.late ? 'Terlambat' : 'Tepat waktu'}</Badge></TableCell>
                                <TableCell><div className="flex gap-3">{[['Masuk', item.checkInPhoto], ['Pulang', item.checkOutPhoto]].filter(([, url]) => url).map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary underline" aria-label={`Lihat selfie ${label.toLowerCase()} ${item.user.name}`}><Camera className="size-3.5" />{label}</a>)}{!item.checkInPhoto && !item.checkOutPhoto && <span className="text-muted-foreground">-</span>}</div></TableCell>
                            </TableRow>)}
                            {!attendances.data.length && <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">Belum ada presensi pada tanggal ini. Pilih tanggal lain pada kalender.</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </CardContent>
                    <Pagination data={attendances} />
                </Card>
            </div>
        </div>
    </AuthenticatedLayout>;
}
