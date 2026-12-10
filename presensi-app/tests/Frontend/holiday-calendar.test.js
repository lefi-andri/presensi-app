import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import Holidays from 'date-holidays';
import { calendarDate, holidayDateKey, indonesiaHolidays, indonesiaHolidaySource, mergeHolidayDates } from '../../resources/js/lib/holiday-calendar.js';

test('Indonesia references include named holidays for the requested year', () => {
    const holidays = indonesiaHolidays(2026);
    assert.ok(holidays.some(item => item.date === '2026-08-17' && item.name.includes('Kemerdekaan')));
    assert.ok(holidays.some(item => item.date === '2026-12-25' && item.name.includes('Natal')));
    assert.ok(holidays.every(item => item.date.startsWith('2026-') && item.name.length > 0));
    assert.equal(new Set(holidays.map(item => item.date)).size, holidays.length);
});

test('calendar selections keep the same civil date in WIB across month and year boundaries', () => {
    for (const value of ['2026-01-01', '2026-12-31', '2028-02-29']) {
        assert.equal(holidayDateKey(calendarDate(value)), value);
    }
    assert.equal(holidayDateKey(new Date('2025-12-31T17:00:00Z')), '2026-01-01');
});

test('adding annual references preserves office holidays from other years without duplicates', () => {
    const current = ['2025-12-24', '2026-08-17', '2027-01-02'];
    const references = indonesiaHolidays(2026).map(item => item.date);
    const merged = mergeHolidayDates(current, references);
    assert.ok(merged.includes('2025-12-24'));
    assert.ok(merged.includes('2027-01-02'));
    assert.equal(merged.filter(value => value === '2026-08-17').length, 1);
    assert.deepEqual(current, ['2025-12-24', '2026-08-17', '2027-01-02']);
    assert.deepEqual(merged, [...merged].sort());
});

test('official years contain the published national dates without collective leave', () => {
    assert.equal(indonesiaHolidays(2026).length, 17);
    assert.equal(indonesiaHolidays(2027).length, 18);
    assert.ok(indonesiaHolidays(2026).some(item => item.date === '2026-03-22' && item.name === 'Idul Fitri'));
    assert.ok(indonesiaHolidays(2027).some(item => item.date === '2027-12-26' && item.name.includes('Isra Mikraj')));
    assert.ok(!indonesiaHolidays(2026).some(item => item.date === '2026-12-24'));
    assert.match(indonesiaHolidaySource(2026), /kemenkopmk\.go\.id/);
});

test('offline calendar data stays synchronized with official dates and reference rules', () => {
    const data = JSON.parse(readFileSync(new URL('../../resources/data/indonesia-national-holidays.json', import.meta.url), 'utf8'));
    const official = JSON.parse(readFileSync(new URL('../../resources/data/indonesia-holidays-official.json', import.meta.url), 'utf8'));
    const provider = new Holidays('ID', { languages: 'id', timezone: 'Asia/Jakarta', types: ['public'] });
    for (let year = 2000; year <= 2100; year++) {
        const backend = data.years[year];
        const expected = new Map();
        for (const item of official[year]?.days ?? provider.getHolidays(year).map(day => ({ date: day.date.slice(0, 10), name: day.name }))) {
            if (!item.date.startsWith(`${year}-`)) continue;
            const previous = expected.get(item.date);
            expected.set(item.date, { date: item.date, name: previous ? `${previous.name} / ${item.name}` : item.name });
        }
        assert.deepEqual(backend.days, [...expected.values()].sort((a, b) => a.date.localeCompare(b.date)), `Stale data for ${year}; run npm run holidays:generate`);
        assert.equal(backend.source, indonesiaHolidaySource(year));
        assert.equal(backend.official, year === 2026 || year === 2027);
    }
    assert.deepEqual(indonesiaHolidays(1999), []);
    assert.deepEqual(indonesiaHolidays(2101), []);
});
