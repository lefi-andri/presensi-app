import { Link } from '@inertiajs/react';
import { Button } from '@/Components/metronic/button';

export default function Pagination({ data }) {
    if (data.last_page <= 1) return null;
    return <nav aria-label="Paginasi" className="flex items-center justify-between gap-3 border-t p-5 text-sm">
        <span className="text-muted-foreground">Halaman {data.current_page} dari {data.last_page}</span>
        <div className="flex gap-2">
            {data.prev_page_url ? <Button variant="outline" asChild><Link href={data.prev_page_url} preserveScroll>Sebelumnya</Link></Button> : <Button variant="outline" disabled>Sebelumnya</Button>}
            {data.next_page_url ? <Button variant="outline" asChild><Link href={data.next_page_url} preserveScroll>Berikutnya</Link></Button> : <Button variant="outline" disabled>Berikutnya</Button>}
        </div>
    </nav>;
}
