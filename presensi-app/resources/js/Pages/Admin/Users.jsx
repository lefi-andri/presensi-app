import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Badge } from '@/Components/metronic/badge';
import { Textarea } from '@/Components/ui/textarea';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/Components/metronic/card';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/Components/metronic/table';
import { Button } from '@/Components/metronic/button';
import { Input } from '@/Components/metronic/input';
import { UserPlus } from 'lucide-react';
import InputError from '@/Components/InputError';
import Pagination from '@/Components/Pagination';

const registrationLabels = { pending: 'Menunggu verifikasi', approved: 'Aktif', rejected: 'Ditolak' };
const formatDate = value => value ? new Date(value).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) : '-';

export function RegistrationReview({ user }) {
    const [open, setOpen] = useState(false);
    const form = useForm({ status: 'approved', data_checked: false, review_note: '' });
    function decide(status) {
        if (form.processing) return;
        form.transform(data => ({ ...data, status }));
        form.patch(route('admin.users.registration.review', user.id), { preserveScroll: true, onSuccess: () => setOpen(false) });
    }
    return <div className="mt-3 max-w-sm space-y-3">
        {!open ? <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Validasi & Verifikasi</Button> : <div aria-busy={form.processing} className="space-y-3 rounded-lg border bg-muted/30 p-4">
            <p className="text-sm font-medium">Periksa nama dan email pendaftar sebelum mengaktifkan akun.</p>
            <p className="text-xs text-muted-foreground">Mendaftar: {formatDate(user.created_at)} WIB. Persetujuan memberi akses web/mobile sesuai role.</p>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="form-checkbox mt-1 rounded text-primary" checked={form.data.data_checked} disabled={form.processing} onChange={event => form.setData('data_checked', event.target.checked)} /><span>Saya sudah memeriksa dan memvalidasi data pendaftar.</span></label>
            <InputError message={form.errors.data_checked} />
            {!form.data.data_checked && <p className="text-xs text-muted-foreground">Centang konfirmasi pemeriksaan data untuk mengaktifkan tombol verifikasi.</p>}
            <label htmlFor={`registration-note-${user.id}`} className="block text-sm font-medium">Catatan verifikasi (wajib jika ditolak)</label>
            <Textarea id={`registration-note-${user.id}`} value={form.data.review_note} onChange={event => form.setData('review_note', event.target.value)} disabled={form.processing} rows={3} maxLength={500} />
            <InputError message={form.errors.review_note || form.errors.status || form.errors.registration} />
            <div className="flex flex-wrap gap-2"><Button type="button" size="sm" disabled={form.processing || !form.data.data_checked} onClick={() => decide('approved')}>Verifikasi & Aktifkan</Button><Button type="button" size="sm" variant="destructive" disabled={form.processing} onClick={() => decide('rejected')}>Tolak</Button><Button type="button" size="sm" variant="ghost" disabled={form.processing} onClick={() => setOpen(false)}>Batal</Button></div>
            {form.processing && <p role="status" className="text-sm text-muted-foreground">Menyimpan hasil verifikasi...</p>}
        </div>}
    </div>;
}

function UserRow({ user, roles, self, canReviewRegistration }) {
    const form = useForm({ roles: user.roles.map(role => role.name) });
    const toggle = name => form.setData('roles', form.data.roles.includes(name) ? form.data.roles.filter(role => role !== name) : [...form.data.roles, name]);
    return <TableRow>
        <TableCell><p className="font-medium">{user.name}{self && ' (Anda)'}</p><p className="mt-1 text-xs text-muted-foreground">{user.email}</p></TableCell>
        <TableCell><Badge variant={user.registration_status === 'approved' ? 'primary' : 'secondary'}>{user.registration_source === 'self' && user.registration_status === 'approved' ? 'Terverifikasi' : registrationLabels[user.registration_status]}</Badge>
            <p className="mt-2 text-xs text-muted-foreground">{user.registration_source === 'self' ? 'Pendaftaran mandiri /register' : user.registration_source === 'admin' ? 'Ditambahkan admin' : 'Akun lama'}</p>
            {user.registration_reviewer && <p className="mt-2 text-xs text-muted-foreground">Oleh {user.registration_reviewer.name}<br />{formatDate(user.registration_reviewed_at)} WIB</p>}
            {user.registration_review_note && <p className="mt-2 max-w-sm whitespace-pre-wrap break-words text-xs">Catatan: {user.registration_review_note}</p>}
            {canReviewRegistration && !self && user.registration_source === 'self' && user.registration_status === 'pending' && <RegistrationReview user={user} />}
        </TableCell>
        <TableCell><form id={`user-${user.id}`} onSubmit={event => { event.preventDefault(); form.put(route('admin.users.roles.update', user.id), { preserveScroll: true }); }}>
            <fieldset disabled={self || form.processing} className="flex flex-wrap gap-4" aria-label={`Role ${user.name}`}>
                {roles.map(role => <label key={role.id} className="flex items-center gap-2"><input className="form-checkbox rounded text-primary" type="checkbox" checked={form.data.roles.includes(role.name)} onChange={() => toggle(role.name)} />{role.name}</label>)}
            </fieldset><InputError message={Object.values(form.errors)[0]} className="mt-2" />
        </form></TableCell>
        <TableCell className="text-right"><Button type="submit" form={`user-${user.id}`} disabled={self || form.processing || !form.isDirty}>{form.processing ? 'Menyimpan...' : 'Simpan'}</Button></TableCell>
    </TableRow>;
}

function CreateUser({ roles }) {
    const form = useForm({ name: '', email: '', password: '', password_confirmation: '', role: 'employee' });
    function submit(event) {
        event.preventDefault();
        form.post(route('admin.users.store'), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    }
    return <Card className="mb-6"><CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="size-5" />Tambah pengguna</CardTitle></CardHeader><CardContent>
        <form onSubmit={submit}><fieldset disabled={form.processing} className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2"><label htmlFor="new-user-name" className="text-sm font-medium">Nama lengkap</label><Input id="new-user-name" value={form.data.name} onChange={e => form.setData('name', e.target.value)} required maxLength={255} autoComplete="off" /><InputError message={form.errors.name} /></div>
            <div className="space-y-2"><label htmlFor="new-user-email" className="text-sm font-medium">Email</label><Input id="new-user-email" type="email" value={form.data.email} onChange={e => form.setData('email', e.target.value)} required maxLength={255} autoComplete="off" /><InputError message={form.errors.email} /></div>
            <div className="space-y-2"><label htmlFor="new-user-password" className="text-sm font-medium">Password</label><Input id="new-user-password" type="password" value={form.data.password} onChange={e => form.setData('password', e.target.value)} required minLength={8} maxLength={255} autoComplete="new-password" /><p className="text-xs text-muted-foreground">Minimal 8 karakter.</p><InputError message={form.errors.password} /></div>
            <div className="space-y-2"><label htmlFor="new-user-password-confirmation" className="text-sm font-medium">Konfirmasi password</label><Input id="new-user-password-confirmation" type="password" value={form.data.password_confirmation} onChange={e => form.setData('password_confirmation', e.target.value)} required minLength={8} maxLength={255} autoComplete="new-password" /><InputError message={form.errors.password_confirmation} /></div>
            <div className="space-y-2"><label htmlFor="new-user-role" className="text-sm font-medium">Role</label><select id="new-user-role" value={form.data.role} onChange={e => form.setData('role', e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>{roles.map(role => <option key={role.id} value={role.name}>{role.name}</option>)}</select><InputError message={form.errors.role} /></div>
            <div className="flex items-end"><Button type="submit" disabled={form.processing}><UserPlus />{form.processing ? 'Menyimpan...' : 'Tambah pengguna'}</Button></div>
        </fieldset></form>
    </CardContent></Card>;
}

export default function Users({ users, roles, canCreateUser, canReviewRegistration, registrationFilter, pendingRegistrations }) {
    const { auth } = usePage().props;
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Pengguna</h1><p className="mt-1 text-sm text-muted-foreground">Validasi pendaftaran baru serta atur role dan akses pengguna.</p></div>}>
        <Head title="Pengguna" />
        {canCreateUser && <CreateUser roles={roles} />}
        <div className="mb-5 flex flex-wrap items-center gap-3"><Badge variant="secondary">{pendingRegistrations} menunggu verifikasi</Badge><label htmlFor="registration-status" className="text-sm">Status akun</label><select id="registration-status" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={registrationFilter ?? ''} onChange={event => router.get(route('admin.users.index'), { registration_status: event.target.value || undefined }, { preserveState: true, preserveScroll: true })}><option value="">Semua status</option>{Object.entries(registrationLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></div>
        <Card><CardHeader><CardTitle>Daftar pengguna ({users.total})</CardTitle></CardHeader><CardContent className="p-0">
            <Table><TableHeader><TableRow><TableHead>Pengguna</TableHead><TableHead>Validasi & Verifikasi</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Tindakan</TableHead></TableRow></TableHeader><TableBody>
                {users.data.map(user => <UserRow key={user.id} user={user} roles={roles} self={user.id === auth.user.id} canReviewRegistration={canReviewRegistration} />)}
                {!users.data.length && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">Tidak ada pengguna yang sesuai.</TableCell></TableRow>}
            </TableBody></Table>
        </CardContent><Pagination data={users} /></Card>
        <p className="mt-4 text-xs text-muted-foreground">Role akun sendiri tidak dapat diubah melalui halaman ini.</p>
    </AuthenticatedLayout>;
}
