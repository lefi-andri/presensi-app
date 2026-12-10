<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class AccessControlController extends Controller
{
    public function users(Request $request): Response
    {
        $filters = $request->validate(['registration_status' => ['nullable', Rule::in(['pending', 'approved', 'rejected'])]]);

        return Inertia::render('Admin/Users', [
            'users' => User::query()->select('id', 'name', 'email', 'created_at', 'registration_source', 'registration_status', 'registration_reviewed_by', 'registration_reviewed_at', 'registration_review_note')
                ->with(['roles:id,name', 'registrationReviewer:id,name'])
                ->when($filters['registration_status'] ?? null, fn ($query, $status) => $query->where('registration_status', $status))
                ->orderByRaw("CASE WHEN registration_status = 'pending' THEN 0 ELSE 1 END")->orderBy('name')->paginate(15)->withQueryString(),
            'roles' => Role::where('guard_name', 'web')->orderBy('name')->get(['id', 'name']),
            'canCreateUser' => $request->user()->hasRole('admin'),
            'canReviewRegistration' => $request->user()->hasRole('admin'),
            'registrationFilter' => $filters['registration_status'] ?? null,
            'pendingRegistrations' => User::where('registration_status', 'pending')->count(),
        ]);
    }

    public function reviewRegistration(Request $request, User $user): RedirectResponse
    {
        abort_unless($request->user()->hasRole('admin'), 403);
        abort_if($request->user()->is($user), 403);
        $data = $request->validate([
            'status' => ['required', Rule::in(['approved', 'rejected'])],
            'data_checked' => ['exclude_unless:status,approved', 'required', 'accepted'],
            'review_note' => ['required_if:status,rejected', 'nullable', 'string', 'max:500'],
        ]);
        DB::transaction(function () use ($request, $user, $data) {
            $target = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            abort_unless($target->registration_source === 'self', 403);
            if ($target->registration_status !== 'pending') {
                throw ValidationException::withMessages(['registration' => 'Pendaftaran ini sudah diproses. Perbarui halaman untuk melihat status terbaru.']);
            }
            $target->forceFill([
                'registration_status' => $data['status'],
                'registration_reviewed_by' => $request->user()->id,
                'registration_reviewed_at' => now(),
                'registration_review_note' => $data['review_note'] ?? null,
            ])->save();
            if ($data['status'] === 'rejected') {
                $target->tokens()->delete();
            }
            activity('access-control')->causedBy($request->user())->performedOn($target)
                ->event('registration_'.$data['status'])->withProperties(['status' => $data['status'], 'review_note' => $data['review_note'] ?? null])
                ->log('Admin memverifikasi pendaftaran pengguna');
        });

        return back()->with('success', $data['status'] === 'approved' ? 'Akun berhasil diverifikasi dan dapat login ke web/mobile.' : 'Pendaftaran ditolak. Akun tidak dapat login.');
    }

    public function storeUser(Request $request): RedirectResponse
    {
        abort_unless($request->user()->hasRole('admin'), 403);
        foreach (['name', 'email'] as $field) {
            if (is_string($request->input($field))) {
                $request->merge([$field => $field === 'email' ? mb_strtolower(trim($request->input($field))) : trim($request->input($field))]);
            }
        }
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'confirmed', 'max:255', Password::defaults()],
            'role' => ['required', 'string', Rule::exists('roles', 'name')->where('guard_name', 'web')],
        ]);

        DB::transaction(function () use ($request, $data) {
            $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
            $user->forceFill(['registration_source' => 'admin', 'registration_status' => 'approved', 'registration_reviewed_by' => $request->user()->id, 'registration_reviewed_at' => now()])->save();
            $user->assignRole(Role::findByName($data['role'], 'web'));
            activity('access-control')->causedBy($request->user())->performedOn($user)
                ->event('user_created_by_admin')->withProperties(['roles' => [$data['role']]])
                ->log('Admin menambahkan pengguna');
        });

        return to_route('admin.users.index')->with('success', 'Pengguna berhasil ditambahkan dan dapat login menggunakan akun yang dibuat.');
    }

    public function updateUserRoles(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'roles' => ['present', 'array'],
            'roles.*' => ['string', 'distinct', Rule::exists('roles', 'name')->where('guard_name', 'web')],
        ]);

        abort_if($request->user()->is($user), 403, 'Anda tidak dapat mengubah role sendiri.');

        DB::transaction(function () use ($request, $user, $data) {
            $old = $user->getRoleNames()->all();
            $user->syncRoles($data['roles']);

            activity('access-control')->causedBy($request->user())->performedOn($user)
                ->event('roles_updated')->withProperties(['old' => $old, 'roles' => $data['roles']])
                ->log('Role pengguna diperbarui');
        });

        return back()->with('success', 'Role pengguna berhasil diperbarui.');
    }

    public function roles(): Response
    {
        return Inertia::render('Admin/Roles', [
            'roles' => Role::where('guard_name', 'web')->with('permissions:id,name')->withCount('users')->orderBy('name')->get(),
            'permissions' => Permission::where('guard_name', 'web')->orderBy('name')->pluck('name'),
        ]);
    }

    public function updateRolePermissions(Request $request, Role $role): RedirectResponse
    {
        abort_unless($role->guard_name === 'web', 404);
        abort_if($role->name === 'admin', 403, 'Hak akses role admin dilindungi.');
        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', 'distinct', Rule::exists('permissions', 'name')->where('guard_name', 'web')],
        ]);

        DB::transaction(function () use ($request, $role, $data) {
            $old = $role->permissions->pluck('name')->all();
            $role->syncPermissions($data['permissions']);

            activity('access-control')->causedBy($request->user())->performedOn($role)
                ->event('permissions_updated')->withProperties(['old' => $old, 'permissions' => $data['permissions']])
                ->log('Hak akses role diperbarui');
        });

        return back()->with('success', 'Hak akses berhasil diperbarui.');
    }
}
