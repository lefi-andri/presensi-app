import { TZDate } from '@daypicker/react';
import holidayData from '../../data/indonesia-national-holidays.json' with { type: 'json' };

export const holidayTimezone = 'Asia/Jakarta';
const dateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: holidayTimezone, year: 'numeric', month: '2-digit', day: '2-digit' });

export function holidayDateKey(date) {
    return dateFormatter.format(date);
}

export function calendarDate(value) {
    const [year, month, day] = value.split('-').map(Number);
    return new TZDate(year, month - 1, day, 12, 0, 0, holidayTimezone);
}

export function indonesiaHolidays(year) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return [];
    return holidayData.years[year]?.days ?? [];
}

export function indonesiaHolidaySource(year) {
    return holidayData.years[year]?.source ?? 'https://github.com/commenthol/date-holidays';
}

export function mergeHolidayDates(current, additional) {
    return [...new Set([...current, ...additional])].sort();
}
