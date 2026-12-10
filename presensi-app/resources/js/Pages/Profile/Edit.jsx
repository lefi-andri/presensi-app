import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Card, CardContent } from '@/Components/metronic/card';
import { Head } from '@inertiajs/react';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';

export default function Edit({ mustVerifyEmail, status }) {
    return <AuthenticatedLayout header={<h1 className="text-2xl font-semibold">Profil Saya</h1>}>
        <Head title="Profil Saya" />
        <div className="space-y-6">
            <Card><CardContent><UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} className="max-w-xl" /></CardContent></Card>
            <Card><CardContent><UpdatePasswordForm className="max-w-xl" /></CardContent></Card>
            <Card><CardContent><DeleteUserForm className="max-w-xl" /></CardContent></Card>
        </div>
    </AuthenticatedLayout>;
}
