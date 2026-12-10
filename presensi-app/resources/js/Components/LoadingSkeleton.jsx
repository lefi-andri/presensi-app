import { cn } from '@/lib/utils';

export function Skeleton({ className }) {
    return <div aria-hidden="true" className={cn('rounded-md bg-muted motion-safe:animate-pulse', className)} />;
}

export default function LoadingSkeleton({ variant = 'page', label = 'Memuat data...' }) {
    return <div role="status" aria-label={label} aria-busy="true" className="space-y-5">
        <span className="sr-only">{label}</span>
        {variant === 'map' ? <div className="relative h-[340px] overflow-hidden rounded-lg border bg-muted/30"><div className="grid h-full grid-cols-3 gap-3 p-4">{Array.from({ length: 9 }, (_, index) => <Skeleton key={index} className="rounded-xl" />)}</div><Skeleton className="absolute left-[45%] top-[40%] size-12 rounded-full bg-primary/20" /></div> : variant === 'calendar' ? <div className="max-w-sm space-y-4 rounded-xl border bg-background p-5"><Skeleton className="h-7 w-40" /><div className="grid grid-cols-7 gap-2">{Array.from({ length: 35 }, (_, index) => <Skeleton key={index} className="aspect-square" />)}</div></div> : <>
            <Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-64 max-w-full" />
            {variant === 'page' && <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-3 rounded-xl border bg-background p-5"><Skeleton className="size-9" /><Skeleton className="h-6 w-16" /><Skeleton className="h-3 w-24 max-w-full" /></div>)}</div>}
            <div className="space-y-5 rounded-xl border bg-background p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex items-center gap-4"><Skeleton className="size-10 shrink-0 rounded-full" /><div className="grow space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>)}</div>
        </>}
    </div>;
}
