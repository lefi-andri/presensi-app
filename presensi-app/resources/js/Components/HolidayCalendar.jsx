import { useMemo, useState } from 'react';
import { DayPicker, TZDate } from '@daypicker/react';
import { id } from '@daypicker/react/locale';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { Button } from '@/Components/metronic/button';
import { calendarDate, holidayDateKey, holidayTimezone, indonesiaHolidays, indonesiaHolidaySource, mergeHolidayDates } from '@/lib/holiday-calendar';
import '@daypicker/react/style.css';
import './holiday-calendar.css';

const formatDate = value => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: holidayTimezone }).format(calendarDate(value));

export default function HolidayCalendar({ values, onChange, disabled = false }) {
    const [month, setMonth] = useState(() => TZDate.tz(holidayTimezone));
    const [message, setMessage] = useState('');
    const year = month.getFullYear();
    const references = useMemo(() => indonesiaHolidays(year), [year]);
    const selected = useMemo(() => values.map(calendarDate), [values]);
    const referenceDates = useMemo(() => references.map(item => calendarDate(item.date)), [references]);
    const referenceNames = new Map(references.map(item => [item.date, item.name]));
    const additions = references.filter(item => !values.includes(item.date));

    function update(dates) {
        if (disabled) return;
        if (dates.length > 366) { setMessage('Maksimal 366 tanggal libur tersimpan. Hapus tanggal yang tidak digunakan sebelum menambah.'); return; }
        setMessage(''); onChange(dates);
    }

    return <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">Klik tanggal untuk menambah atau membatalkan pilihan libur kantor. Tanggal terpilih baru berlaku setelah menekan Simpan pengaturan.</p>
        <div className="overflow-x-auto rounded-lg border p-3">
            <DayPicker className="holiday-calendar" mode="multiple" locale={id} timeZone={holidayTimezone} weekStartsOn={1} month={month} onMonthChange={setMonth} captionLayout="dropdown" navLayout="after" startMonth={new TZDate(2000, 0, 1, holidayTimezone)} endMonth={new TZDate(2100, 11, 31, holidayTimezone)} selected={selected} onSelect={dates => update((dates ?? []).map(holidayDateKey).sort())} disabled={disabled} modifiers={{ reference: referenceDates }} modifiersClassNames={{ reference: 'national-holiday' }} footer={`${values.length} tanggal libur dipilih.`} aria-label="Kalender hari libur kantor" />
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-2"><span className="size-3 rounded-full bg-primary" />Libur kantor dipilih</span><span className="flex items-center gap-2"><span className="size-3 rounded-full border-2 border-rose-500" />Libur nasional</span></div>
        <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-sm font-semibold">Referensi libur Indonesia {year}</h4><Button type="button" variant="outline" size="sm" disabled={disabled || additions.length === 0} onClick={() => { update(mergeHolidayDates(values, additions.map(item => item.date))); }}><CalendarPlus />Tambahkan {additions.length} tanggal</Button></div>
            <p className="text-xs leading-relaxed text-muted-foreground">Tanggal nasional 2026–2027 mengikuti data Kemenko PMK; tahun lainnya merupakan referensi kalender. Tinjau tanggal sebelum disimpan. Cuti bersama dan libur khusus perusahaan dapat dipilih sendiri di kalender.</p>
            <div className="max-h-56 overflow-y-auto rounded-lg border bg-background">
                {references.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Referensi belum tersedia untuk tahun ini.</p> : references.map(item => <label key={item.date} className="flex cursor-pointer items-start gap-3 border-b p-3 text-sm last:border-b-0"><input type="checkbox" className="form-checkbox mt-0.5 rounded text-primary" checked={values.includes(item.date)} disabled={disabled} onChange={() => update(values.includes(item.date) ? values.filter(date => date !== item.date) : mergeHolidayDates(values, [item.date]))} /><span><span className="block font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{formatDate(item.date)}</span></span></label>)}
            </div>
            <a className="text-xs text-primary underline" href={indonesiaHolidaySource(year)} target="_blank" rel="noopener noreferrer">Sumber data & cakupan kalender</a>
        </div>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <div className="flex items-center justify-between"><h4 className="text-sm font-semibold">Tanggal libur terpilih ({values.length})</h4></div>
        {values.length === 0 ? <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">Belum ada tanggal libur khusus.</p> : <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">{values.map(date => <li key={date} className="flex items-center justify-between gap-3 px-4 py-2"><span className="text-sm">{formatDate(date)}{referenceNames.has(date) && <span className="mt-0.5 block text-xs text-muted-foreground">{referenceNames.get(date)}</span>}</span><Button type="button" variant="ghost" mode="icon" disabled={disabled} aria-label={`Hapus tanggal libur ${date}`} onClick={() => update(values.filter(value => value !== date))}><Trash2 className="size-4" /></Button></li>)}</ul>}
    </div>;
}
