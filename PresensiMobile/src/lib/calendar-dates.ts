// Calendar values are civil dates, independent of the device's time zone.
export const MIN_CALENDAR_DATE = "2000-01-01";
export const MAX_CALENDAR_DATE = "2100-12-31";

export function calendarDate(value: string): Date {
  return new Date(`${value}T12:00:00Z`);
}

export function calendarLabel(value: string, monthOnly = false): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC", year: "numeric", month: "long", ...(monthOnly ? {} : { day: "numeric" }),
  }).format(calendarDate(value.length === 7 ? `${value}-01` : value));
}

export function shiftCalendarMonth(value: string, delta: number): string {
  const date = calendarDate(`${value.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 10);
}

export function calendarCells(month: string): (string | null)[] {
  const first = calendarDate(`${month.slice(0, 7)}-01`);
  const leading = (first.getUTCDay() + 6) % 7;
  const last = calendarDate(shiftCalendarMonth(month, 1));
  last.setUTCDate(0);
  const days = last.getUTCDate();
  return Array.from({ length: Math.ceil((leading + days) / 7) * 7 }, (_, index) => {
    const day = index - leading + 1;
    return day > 0 && day <= days ? `${month.slice(0, 7)}-${String(day).padStart(2, "0")}` : null;
  });
}

export type CalendarLimits = { min?: string; max?: string; workDays?: number[]; holidays?: string[] };

export function canSelectDate(value: string, limits: CalendarLimits = {}): boolean {
  if (value < (limits.min ?? MIN_CALENDAR_DATE) || value > (limits.max ?? MAX_CALENDAR_DATE)) return false;
  const weekday = calendarDate(value).getUTCDay() || 7;
  return (!limits.workDays || limits.workDays.includes(weekday)) && !limits.holidays?.includes(value);
}
