import { useState } from 'react';
import { DayPicker } from '@daypicker/react';
import { id as indonesian } from '@daypicker/react/locale';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/Components/metronic/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';
import { Input } from '@/Components/metronic/input';
import { calendarDate, holidayDateKey, holidayTimezone, indonesiaHolidays } from '@/lib/holiday-calendar';
import '@daypicker/react/style.css';
import './holiday-calendar.css';

export default function DatePicker({ id, value, onChange, min = '2000-01-01', max = '2100-12-31', workDays, holidays = [], disabled = false, required = false, label = 'Pilih tanggal' }) {
    const [open, setOpen] = useState(false);
    const today = holidayDateKey(new Date());
    const current = value || (today < min ? min : today > max ? max : today);
    const [month, setMonth] = useState(() => calendarDate(current));
    const references = indonesiaHolidays(month.getFullYear());
    const selected = value ? calendarDate(value) : undefined;
    const caption = selected ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: holidayTimezone }).format(selected) : label;
    function show(next) { if (disabled) return; if (next) setMonth(calendarDate(current)); setOpen(next); }
    return <Popover open={open && !disabled} onOpenChange={show}>
        <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled} aria-label={`${label}${value ? `, ${caption}` : ''}`} aria-required={required} className="h-10 w-full justify-between font-normal"><span className="truncate">{caption}</span><CalendarDays className="size-4 shrink-0 text-muted-foreground" /></Button></PopoverTrigger>
        <PopoverContent align="start" className="max-h-[min(36rem,var(--radix-popover-content-available-height))] w-auto max-w-[calc(100vw-24px)] overflow-y-auto p-3">
            <DayPicker className="holiday-calendar" mode="single" required={required} locale={indonesian} timeZone={holidayTimezone} weekStartsOn={1} month={month} onMonthChange={setMonth} captionLayout="dropdown" navLayout="after" startMonth={calendarDate(min)} endMonth={calendarDate(max)} selected={selected} today={calendarDate(today)} autoFocus
                disabled={date => { const key = holidayDateKey(date); const weekday = date.getDay() || 7; return key < min || key > max || Boolean(workDays && !workDays.includes(weekday)) || holidays.includes(key); }}
                onSelect={date => { if (date) { onChange(holidayDateKey(date)); setOpen(false); } else if (!required) { onChange(''); setOpen(false); } }}
                modifiers={{ reference: references.map(item => calendarDate(item.date)) }} modifiersClassNames={{ reference: 'national-holiday' }} aria-label={label} />
            <p className="mt-3 max-w-64 text-xs text-muted-foreground">Pilih bulan dan tahun, lalu klik tanggal. Garis merah menandai libur nasional.</p>
            {!required && value && <Button type="button" variant="ghost" size="sm" className="mt-2 w-full" onClick={() => { onChange(''); setOpen(false); }}>Kosongkan tanggal</Button>}
        </PopoverContent>
    </Popover>;
}

export function DateTimePicker({ id, value, onChange, disabled = false }) {
    const date = value?.slice(0, 10) ?? '';
    const time = value?.slice(11, 16) ?? '';
    function selectDate(next) {
        const currentTime = new Intl.DateTimeFormat('en-GB', { timeZone: holidayTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
        onChange(next ? `${next}T${time || currentTime}` : '');
    }
    return <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <DatePicker id={id} label="Tanggal tayang" value={date} onChange={selectDate} disabled={disabled} />
        <div><label htmlFor={`${id}-time`} className="sr-only">Jam tayang (WIB)</label><Input id={`${id}-time`} type="time" value={time} required={Boolean(date)} disabled={disabled || !date} onChange={event => { if (event.target.value) onChange(`${date}T${event.target.value}`); }} /></div>
    </div>;
}
