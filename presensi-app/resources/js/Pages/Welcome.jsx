import { Head, Link, usePage } from '@inertiajs/react';
import GuestLayout from '@/Layouts/GuestLayout';
import { Button } from '@/Components/metronic/button';

export default function Welcome({ canRegister }) {
    const { auth } = usePage().props;
    return <GuestLayout><Head title="Selamat Datang" /><div className="space-y-6 text-center">
        <div><h1 className="text-2xl font-semibold">Selamat datang di PresensiApp</h1><p className="mt-3 text-sm text-muted-foreground">Masuk ke workspace untuk mengelola akun dan akses aplikasi Anda.</p></div>
        <div className="flex justify-center gap-3">
            <Button asChild><Link href={route(auth.user ? 'dashboard' : 'login')}>{auth.user ? 'Buka dashboard' : 'Masuk'}</Link></Button>
            {!auth.user && canRegister && <Button variant="outline" asChild><Link href={route('register')}>Daftar akun</Link></Button>}
        </div>
    </div></GuestLayout>;
}
