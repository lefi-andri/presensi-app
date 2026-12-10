import { Link } from '@inertiajs/react';
import { Card, CardContent } from '@/Components/metronic/card';

export default function GuestLayout({ children }) {
    return <div className="flex min-h-screen items-center justify-center bg-muted/40 bg-cover bg-center px-4 py-12" style={{ backgroundImage: "url('/media/app/auth-bg.png')" }}>
        <div className="w-full max-w-md">
            <Link href="/" className="mb-8 flex items-center justify-center gap-3 text-xl font-semibold">
                <img src="/media/app/mini-logo.svg" alt="" className="size-9" />PresensiApp
            </Link>
            <Card><CardContent className="p-6 sm:p-8">{children}</CardContent></Card>
            <p className="mt-6 text-center text-xs text-muted-foreground">PresensiApp · Powered by Metronic</p>
        </div>
    </div>;
}
