import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage } from '@inertiajs/react';
import { Activity, ShieldCheck, UserRound } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/Components/metronic/card';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';

export default function Dashboard() {
    const { auth } = usePage().props;
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Dashboard</h1><p className="mt-1 text-sm text-muted-foreground">Selamat datang kembali, {auth.user.name}.</p></div>}>
        <Head title="Dashboard" />
        <div className="grid gap-5 md:grid-cols-3">
            <Card><CardContent><UserRound className="mb-5 size-7 text-primary" /><p className="text-sm text-muted-foreground">Akun aktif</p><h2 className="mt-2 truncate text-lg font-semibold">{auth.user.name}</h2><p className="mt-1 truncate text-sm text-muted-foreground">{auth.user.email}</p></CardContent></Card>
            <Card><CardContent><ShieldCheck className="mb-5 size-7 text-primary" /><p className="text-sm text-muted-foreground">Role Anda</p><div className="mt-3 flex flex-wrap gap-2">{auth.roles.length ? auth.roles.map(role => <Badge key={role} variant="secondary">{role}</Badge>) : <span className="text-sm">Belum memiliki role</span>}</div></CardContent></Card>
            <Card><CardContent><Activity className="mb-5 size-7 text-primary" /><p className="text-sm text-muted-foreground">Hak akses</p><p className="mt-2 text-2xl font-semibold">{auth.permissions.length}</p><p className="mt-1 text-sm text-muted-foreground">Izin yang diberikan kepada akun Anda</p></CardContent></Card>
        </div>
        <Card className="mt-6"><CardHeader><CardTitle>Workspace Anda</CardTitle></CardHeader><CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">Kelola akun dan akses fitur sesuai hak akses yang diberikan.</p>
            <div className="flex flex-wrap gap-3">
                <Button asChild><Link href={route('requests.index')}>Pengajuan cuti, izin & dinas luar</Link></Button>
                <Button variant="outline" asChild><Link href={route('work-schedule.index')}>Jadwal kerja</Link></Button>
                <Button variant="outline" asChild><Link href={route('profile.edit')}>Pengaturan profil</Link></Button>
                {auth.permissions.includes('users.manage') && <Button asChild><Link href={route('admin.users.index')}>Kelola pengguna</Link></Button>}
                {auth.permissions.includes('activity.view') && <Button variant="outline" asChild><Link href={route('admin.activity-logs.index')}>Lihat log aktivitas</Link></Button>}
            </div>
        </CardContent></Card>
    </AuthenticatedLayout>;
}
