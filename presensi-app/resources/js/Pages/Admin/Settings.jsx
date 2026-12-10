import { Head, useForm } from '@inertiajs/react';
import { lazy, Suspense, useState } from 'react';
import LoadingSkeleton from '@/Components/LoadingSkeleton';
import { CalendarDays, Clock3, LocateFixed, MapPin, Save, Settings as SettingsIcon } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/metronic/card';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';
import { Input } from '@/Components/metronic/input';
import InputError from '@/Components/InputError';

const OfficeMap = lazy(() => import('@/Components/OfficeMap'));
const HolidayCalendar = lazy(() => import('@/Components/HolidayCalendar'));
const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function Field({ label, hint, name, form, ...props }) {
    return <div className="space-y-2">
        <label htmlFor={name} className="text-sm font-medium">{label}</label>
        <Input id={name} name={name} value={form.data[name]} onChange={event => form.setData(name, event.target.value)} aria-invalid={!!form.errors[name]} aria-describedby={`${name}-help ${name}-error`} {...props} />
        {hint && <p id={`${name}-help`} className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
        <InputError id={`${name}-error`} message={form.errors[name]} />
    </div>;
}

export default function Settings({ settings, timezone }) {
    const form = useForm({ ...settings, latitude: settings.latitude ?? '', longitude: settings.longitude ?? '' });
    const [locating, setLocating] = useState(false);
    const [locationMessage, setLocationMessage] = useState('');
    const lat = Number(form.data.latitude);
    const lng = Number(form.data.longitude);
    const validLocation = String(form.data.latitude).trim() !== '' && String(form.data.longitude).trim() !== '' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

    function locate() {
        setLocationMessage('');
        if (!window.isSecureContext || !navigator.geolocation) {
            setLocationMessage('Lokasi perangkat memerlukan HTTPS atau localhost. Anda tetap bisa mengisi koordinat dari Google Maps.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(position => {
            form.setData(previous => ({ ...previous, latitude: position.coords.latitude.toFixed(7), longitude: position.coords.longitude.toFixed(7) }));
            setLocationMessage(`Koordinat terisi, akurasi perangkat sekitar ${Math.round(position.coords.accuracy)} meter. Periksa titik kantor sebelum menyimpan.`);
            setLocating(false);
        }, () => {
            setLocationMessage('Lokasi tidak berhasil diambil. Periksa izin browser atau isi koordinat secara manual.');
            setLocating(false);
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    }

    return <AuthenticatedLayout header={<div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Settings</h1><p className="mt-1 text-sm text-muted-foreground">Atur kantor dan aturan presensi untuk seluruh karyawan.</p></div>
        <Badge variant={settings.latitude !== null && settings.longitude !== null ? 'secondary' : 'outline'}>{settings.latitude !== null && settings.longitude !== null ? 'Koordinat kantor tersimpan' : 'Koordinat kantor belum diatur'}</Badge>
    </div>}>
        <Head title="Settings Presensi" />
        <form onSubmit={event => { event.preventDefault(); form.put(route('admin.settings.update'), { preserveScroll: true }); }}>
            <fieldset disabled={form.processing} className="space-y-6">
                <div className="grid items-start gap-6 xl:grid-cols-2">
                    <Card>
                        <CardHeader><CardTitle className="flex items-center gap-2"><SettingsIcon className="size-5 text-primary" />Perusahaan & kantor</CardTitle></CardHeader>
                        <CardContent className="space-y-5">
                            <Field form={form} name="company" label="Nama perusahaan" required maxLength={150} />
                            <Field form={form} name="office" label="Nama / lokasi kantor" required maxLength={150} hint="Ditampilkan sebagai lokasi kerja di aplikasi karyawan." />
                            <div className="rounded-lg bg-muted/60 p-4 text-sm"><span className="font-medium">Zona waktu: {timezone} (WIB)</span><p className="mt-1 text-xs text-muted-foreground">Jam kerja dan tanggal presensi mengikuti Waktu Indonesia Barat.</p></div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="size-5 text-primary" />Lokasi & validasi GPS</CardTitle></CardHeader>
                        <CardContent className="space-y-5">
                            <Suspense fallback={<LoadingSkeleton variant="map" label="Memuat peta kantor..." />}>
                                <OfficeMap latitude={validLocation ? lat : null} longitude={validLocation ? lng : null} radius={form.data.radius_meters} disabled={form.processing || locating} onChange={(latitude, longitude) => {
                                    form.setData(previous => ({ ...previous, latitude: latitude.toFixed(7), longitude: longitude.toFixed(7) }));
                                    setLocationMessage('Pin diperbarui. Tekan Simpan pengaturan untuk menerapkan lokasi kantor.');
                                }} />
                            </Suspense>
                            <p className="text-xs leading-relaxed text-muted-foreground">Koordinat juga dapat diisi manual. Angka pertama adalah latitude, angka kedua longitude.</p>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field form={form} name="latitude" label="Latitude" type="number" step="any" min={-90} max={90} placeholder="Contoh: -6.2000000" hint="Rentang -90 sampai 90." />
                                <Field form={form} name="longitude" label="Longitude" type="number" step="any" min={-180} max={180} placeholder="Contoh: 106.8166667" hint="Rentang -180 sampai 180." />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" variant="outline" disabled={locating} onClick={locate}><LocateFixed />{locating ? 'Mengambil lokasi…' : 'Gunakan lokasi perangkat'}</Button>
                                {validLocation && <Button type="button" variant="outline" asChild><a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer">Periksa titik di Maps</a></Button>}
                            </div>
                            <p className="text-xs text-muted-foreground">Gunakan lokasi perangkat hanya saat berada di kantor. Mengosongkan kedua koordinat menonaktifkan presensi WFO. WFH/WFA memerlukan pengajuan yang disetujui untuk setiap tanggal.</p>
                            {locationMessage && <p role="status" className="text-sm">{locationMessage}</p>}
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field form={form} name="radius_meters" label="Radius presensi (meter)" type="number" min={1} max={10000} step={1} required hint="Jarak maksimum karyawan dari titik kantor, 1–10.000 meter." />
                                <Field form={form} name="max_accuracy_meters" label="Batas akurasi GPS (meter)" type="number" min={1} max={1000} step={1} required hint="Nilai ketidakpastian GPS maksimum yang diterima, 1–1.000 meter. Semakin kecil, semakin ketat." />
                            </div>
                            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-xs leading-relaxed">Presensi masuk dan pulang tetap wajib GPS dan selfie. Server memeriksa jarak, akurasi GPS, dan bukti foto.</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="flex items-center gap-2"><Clock3 className="size-5 text-primary" />Jam & hari kerja</CardTitle></CardHeader>
                        <CardContent className="space-y-5">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field form={form} name="start_time" label="Jam masuk (WIB)" type="time" required hint="Menjadi batas penentuan keterlambatan presensi baru." />
                                <Field form={form} name="end_time" label="Jam pulang (WIB)" type="time" required hint="Harus setelah jam masuk pada hari yang sama." />
                            </div>
                            <div><p className="mb-3 text-sm font-medium" id="work-days-label">Hari kerja</p>
                                <div className="flex flex-wrap gap-3" role="group" aria-labelledby="work-days-label">{weekdays.map((day, index) => <label key={day} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><input type="checkbox" className="form-checkbox rounded text-primary" checked={form.data.work_days.includes(index + 1)} onChange={() => form.setData('work_days', form.data.work_days.includes(index + 1) ? form.data.work_days.filter(value => value !== index + 1) : [...form.data.work_days, index + 1].sort())} />{day}</label>)}</div>
                                <InputError className="mt-2" message={form.errors.work_days ?? Object.entries(form.errors).find(([key]) => key.startsWith('work_days.'))?.[1]} />
                            </div>
                            <p className="text-xs leading-relaxed text-muted-foreground">Hari di luar pilihan ini dianggap libur. Jam pulang adalah jadwal acuan; sistem tetap menerima presensi pulang lebih awal. Jadwal baru tidak mengubah status keterlambatan yang sudah tercatat.</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-primary" />Hari libur kantor</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm leading-relaxed text-muted-foreground">Libur terpilih dikecualikan dari hari kerja dan perhitungan tanpa kabar, serta ditampilkan di kalender mobile.</p>
                            <Suspense fallback={<LoadingSkeleton variant="calendar" label="Memuat kalender hari libur..." />}>
                                <HolidayCalendar values={form.data.holidays} onChange={holidays => form.setData('holidays', holidays)} disabled={form.processing} />
                            </Suspense>
                            <InputError message={form.errors.holidays ?? Object.entries(form.errors).find(([key]) => key.startsWith('holidays.'))?.[1]} />
                        </CardContent>
                    </Card>
                </div>
                {form.hasErrors && <p role="alert" className="text-sm text-destructive">Pengaturan belum disimpan. Periksa kolom yang ditandai.</p>}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background p-5">
                    <p className="max-w-2xl text-sm text-muted-foreground">Perubahan berlaku untuk seluruh karyawan setelah disimpan. Aplikasi mobile menerima pengaturan baru saat dashboard diperbarui. Perubahan tercatat di Log Aktivitas.</p>
                    <Button type="submit" disabled={form.processing || locating || !form.isDirty}><Save />{form.processing ? 'Menyimpan…' : 'Simpan pengaturan'}</Button>
                </div>
            </fieldset>
        </form>
    </AuthenticatedLayout>;
}
