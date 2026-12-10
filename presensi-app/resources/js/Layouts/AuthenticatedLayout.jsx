import { Link, router, usePage } from '@inertiajs/react';
import LoadingSkeleton from '@/Components/LoadingSkeleton';
import { useEffect, useState } from 'react';
import { Activity, CalendarDays, ClipboardList, LayoutDashboard, LogOut, Megaphone, Menu, Moon, Settings, ShieldCheck, Sun, UserRound, Users } from 'lucide-react';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';
import { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription } from '@/Components/ui/sheet';
import { cn } from '@/lib/utils';

export default function AuthenticatedLayout({ header, children }) {
    const { auth, flash } = usePage().props;
    const [open, setOpen] = useState(false);
    const [pendingVisits, setPendingVisits] = useState(0);
    useEffect(() => {
        const start = router.on('start', event => { if (event.detail.visit.method === 'get') setPendingVisits(count => count + 1); });
        const finish = router.on('finish', event => { if (event.detail.visit.method === 'get') setPendingVisits(count => Math.max(0, count - 1)); });
        return () => { start(); finish(); };
    }, []);
    const [dark, setDark] = useState(() => {
        try { return localStorage.getItem('theme') === 'dark'; } catch { return false; }
    });
    useEffect(() => {
        document.documentElement.classList.toggle('dark', dark);
        try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* Storage can be disabled. */ }
    }, [dark]);

    const links = [
        { name: 'Dashboard', routeName: 'dashboard', icon: LayoutDashboard },
        { name: 'Pengajuan', routeName: 'requests.index', icon: ClipboardList },
        { name: 'Jadwal Kerja', routeName: 'work-schedule.index', icon: CalendarDays },
        { name: 'Presensi', routeName: 'admin.attendances.index', icon: CalendarDays, requiredRole: 'admin' },
        { name: 'Pengumuman', routeName: 'admin.announcements.index', icon: Megaphone, requiredRole: 'admin' },
        { name: 'Pengguna', routeName: 'admin.users.index', icon: Users, permission: 'users.manage' },
        { name: 'Role & Hak Akses', routeName: 'admin.roles.index', icon: ShieldCheck, permission: 'roles.manage' },
        { name: 'Log Aktivitas', routeName: 'admin.activity-logs.index', icon: Activity, permission: 'activity.view' },
        { name: 'Settings', routeName: 'admin.settings.edit', icon: Settings, requiredRole: 'admin' },
        { name: 'Profil Saya', routeName: 'profile.edit', icon: UserRound },
    ].filter(item => (!item.permission || auth.permissions.includes(item.permission)) && (!item.requiredRole || auth.roles.includes(item.requiredRole)));

    const navigation = <>
        <Link href={route('dashboard')} className="sidebar-header flex items-center gap-3 border-b px-6 py-5">
            <img src="/media/app/mini-logo.svg" alt="" className="size-8" />
            <span className="text-lg font-semibold tracking-tight">Presensi<span className="text-primary">App</span></span>
        </Link>
        <nav aria-label="Navigasi utama" className="grow space-y-1 overflow-y-auto p-4">
            <p className="px-3 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Workspace</p>
            {links.map(({ name, routeName, icon: Icon }) => <Link key={routeName} href={route(routeName)} onClick={() => setOpen(false)} aria-current={route().current(routeName) ? 'page' : undefined}
                className={cn('flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors hover:bg-muted', route().current(routeName) ? 'bg-primary/10 text-primary' : 'text-muted-foreground')}>
                <Icon className="size-5" />{name}
            </Link>)}
        </nav>
        <div className="space-y-3 border-t p-5">
            <div className="truncate text-sm font-medium">{auth.user.name}</div>
            <div className="flex flex-wrap gap-1">{auth.roles.map(role => <Badge key={role} variant="secondary">{role}</Badge>)}</div>
            <Button variant="outline" className="w-full" asChild><Link href={route('logout')} method="post" as="button"><LogOut />Keluar</Link></Button>
        </div>
    </>;

    return <div className="demo1 sidebar-fixed header-fixed layout-initialized min-h-screen bg-muted/40">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-background focus:p-3">Ke konten utama</a>
        <aside className="sidebar fixed inset-y-0 start-0 z-40 hidden flex-col border-e bg-background lg:flex">{navigation}</aside>
        <div className="wrapper flex min-h-screen flex-col">
            <header className="header fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 border-b bg-background/95 px-5 backdrop-blur-sm lg:px-8">
                <div className="flex items-center gap-3">
                    <Sheet open={open} onOpenChange={setOpen}>
                        <SheetTrigger asChild><Button variant="ghost" mode="icon" className="lg:hidden" aria-label="Buka navigasi"><Menu /></Button></SheetTrigger>
                        <SheetContent side="left" className="w-[280px] gap-0">
                            <SheetTitle className="sr-only">Navigasi PresensiApp</SheetTitle>
                            <SheetDescription className="sr-only">Menu aplikasi dan pengaturan akun.</SheetDescription>
                            {navigation}
                        </SheetContent>
                    </Sheet>
                    <span className="text-sm text-muted-foreground">Presensi / <span className="text-foreground">Workspace</span></span>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="ghost" mode="icon" onClick={() => setDark(!dark)} aria-label={dark ? 'Gunakan tema terang' : 'Gunakan tema gelap'}>{dark ? <Sun /> : <Moon />}</Button>
                    <Link href={route('profile.edit')} className="flex size-9 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary" aria-label="Buka profil">{auth.user.name.charAt(0).toUpperCase()}</Link>
                </div>
            </header>
            <main id="main-content" className="container-fluid grow py-7 lg:px-8">
                {header && <div className="mb-6">{header}</div>}
                {flash?.success && <div role="status" className="mb-5 rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400">{flash.success}</div>}
                {pendingVisits > 0 && <LoadingSkeleton label="Memuat halaman..." />}
                <div hidden={pendingVisits > 0} aria-busy={pendingVisits > 0}>{children}</div>
            </main>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-muted-foreground lg:px-8"><span>© {new Date().getFullYear()} PresensiApp</span><span>Powered by Metronic</span></footer>
        </div>
    </div>;
}
