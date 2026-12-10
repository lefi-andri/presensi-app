import { readFile, writeFile } from 'node:fs/promises';
import Holidays from 'date-holidays';

const official = JSON.parse(await readFile(new URL('../resources/data/indonesia-holidays-official.json', import.meta.url), 'utf8'));
const provider = new Holidays('ID', { languages: 'id', timezone: 'Asia/Jakarta', types: ['public'] });
const packageInfo = JSON.parse(await readFile(new URL('../node_modules/date-holidays/package.json', import.meta.url), 'utf8'));
const years = {};
for (let year = 2000; year <= 2100; year++) {
    if (official[year]) {
        years[year] = { official: true, source: official[year].source, days: official[year].days };
        continue;
    }
    const grouped = new Map();
    for (const holiday of provider.getHolidays(year)) {
        const date = holiday.date.slice(0, 10);
        if (!date.startsWith(`${year}-`)) continue;
        const previous = grouped.get(date);
        grouped.set(date, { date, name: previous ? `${previous.name} / ${holiday.name}` : holiday.name });
    }
    years[year] = { official: false, source: 'https://github.com/commenthol/date-holidays', days: [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}
await writeFile(new URL('../resources/data/indonesia-national-holidays.json', import.meta.url), `${JSON.stringify({ providerVersion: packageInfo.version, years }, null, 2)}\n`);
console.log('Generated national holiday references for 2000–2100; official dates override 2026 and 2027.');
