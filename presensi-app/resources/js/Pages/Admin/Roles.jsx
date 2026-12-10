import { Head, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/Components/metronic/card';
import { Button } from '@/Components/metronic/button';
import { Badge } from '@/Components/metronic/badge';
import InputError from '@/Components/InputError';

const labels = { 'users.manage': 'Mengelola role pengguna', 'roles.manage': 'Mengelola hak akses role', 'activity.view': 'Melihat log aktivitas' };

function RoleCard({ role, permissions }) {
    const form = useForm({ permissions: role.permissions.map(permission => permission.name) });
    const protectedRole = role.name === 'admin';
    const toggle = name => form.setData('permissions', form.data.permissions.includes(name) ? form.data.permissions.filter(item => item !== name) : [...form.data.permissions, name]);
    return <Card><CardHeader><CardTitle className="capitalize">{role.name}</CardTitle><Badge variant="secondary">{role.users_count} pengguna</Badge></CardHeader>
        <CardContent><form id={`role-${role.id}`} onSubmit={event => { event.preventDefault(); form.put(route('admin.roles.permissions.update', role.id), { preserveScroll: true }); }}>
            <fieldset disabled={protectedRole || form.processing} className="space-y-4" aria-label={`Hak akses ${role.name}`}>
                {permissions.map(name => <label key={name} className="flex items-start gap-3"><input className="form-checkbox mt-1 rounded text-primary" type="checkbox" checked={form.data.permissions.includes(name)} onChange={() => toggle(name)} /><span><span className="block text-sm font-medium">{labels[name] ?? name}</span><span className="text-xs text-muted-foreground">{name}</span></span></label>)}
            </fieldset><InputError message={Object.values(form.errors)[0]} className="mt-3" />
        </form></CardContent>
        <CardFooter>{protectedRole ? <p className="text-xs text-muted-foreground">Hak akses admin dilindungi.</p> : <Button type="submit" form={`role-${role.id}`} disabled={form.processing || !form.isDirty}>{form.processing ? 'Menyimpan...' : 'Simpan hak akses'}</Button>}</CardFooter>
    </Card>;
}

export default function Roles({ roles, permissions }) {
    return <AuthenticatedLayout header={<div><h1 className="text-2xl font-semibold">Role & Hak Akses</h1><p className="mt-1 text-sm text-muted-foreground">Tentukan fitur yang dapat digunakan oleh setiap role.</p></div>}>
        <Head title="Role & Hak Akses" />
        <div className="grid gap-5 xl:grid-cols-3">{roles.map(role => <RoleCard key={role.id} role={role} permissions={permissions} />)}</div>
    </AuthenticatedLayout>;
}
