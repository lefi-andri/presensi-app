import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/Components/metronic/card';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/Components/metronic/table';
import { Badge } from '@/Components/metronic/badge';
import Pagination from '@/Components/Pagination';

export default function ActivityLogs({ activities, logNames, filters }) {
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Log Aktivitas</h1><p className="mt-1 text-sm text-muted-foreground">Riwayat autentikasi, perubahan akun, role, dan hak akses.</p></div>}>
        <Head title="Log Aktivitas" />
        <Card><CardHeader><CardTitle>Riwayat aktivitas ({activities.total})</CardTitle>
            <label className="flex items-center gap-3 text-sm">Kategori
                <select className="form-select rounded-md border-input bg-background text-sm" value={filters.log_name ?? ''} onChange={event => router.get(route('admin.activity-logs.index'), event.target.value ? { log_name: event.target.value } : {}, { preserveState: true, preserveScroll: true })}>
                    <option value="">Semua kategori</option>{logNames.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
            </label>
        </CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>Pelaku</TableHead><TableHead>Aktivitas</TableHead><TableHead>Detail</TableHead></TableRow></TableHeader><TableBody>
            {activities.data.map(item => <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap text-xs">{item.created_at ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(item.created_at)) : '-'} WIB</TableCell>
                <TableCell>{item.causer}</TableCell><TableCell><p className="mb-2">{item.description}</p><Badge variant="secondary">{item.log_name}</Badge><p className="mt-2 text-xs text-muted-foreground">{item.subject}</p></TableCell>
                <TableCell><details><summary className="cursor-pointer text-primary">Lihat perubahan</summary><pre className="mt-2 max-h-60 max-w-sm overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify({ changes: item.attribute_changes, properties: item.properties }, null, 2)}</pre></details></TableCell>
            </TableRow>)}
            {!activities.data.length && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">Belum ada aktivitas untuk ditampilkan.</TableCell></TableRow>}
        </TableBody></Table></CardContent><Pagination data={activities} /></Card>
    </AuthenticatedLayout>;
}
