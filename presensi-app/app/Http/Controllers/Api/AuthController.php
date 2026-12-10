<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MobileUserResource;
use App\Models\PushDevice;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
            'device_name' => ['required', 'string', 'max:100'],
        ]);
        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => ['Email atau password tidak sesuai.']]);
        }

        if (! $user->isApproved()) {
            return response()->json(['message' => $user->registrationMessage(), 'code' => 'account_not_approved'], 403);
        }

        $token = $user->createToken($data['device_name'], ['presensi'], now()->addDays(30));
        activity('authentication')->causedBy($user)->performedOn($user)->event('mobile_login')->log('Login aplikasi mobile');

        return response()->json(['token' => $token->plainTextToken, 'user' => new MobileUserResource($user)]);
    }

    public function me(Request $request): MobileUserResource
    {
        return new MobileUserResource($request->user());
    }

    public function update(Request $request): MobileUserResource
    {
        $request->user()->update($request->validate(['name' => ['required', 'string', 'max:255']]));

        return new MobileUserResource($request->user()->refresh());
    }

    public function password(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'max:255', 'confirmed'],
        ]);
        if (! Hash::check($data['current_password'], $request->user()->password)) {
            throw ValidationException::withMessages(['current_password' => ['Password saat ini tidak sesuai.']]);
        }
        $request->user()->update(['password' => $data['password']]);
        $request->user()->tokens()->whereKeyNot($request->user()->currentAccessToken()->getKey())->delete();

        return response()->json(['message' => 'Password berhasil diperbarui.']);
    }

    public function logout(Request $request)
    {
        PushDevice::where('personal_access_token_id', $request->user()->currentAccessToken()->getKey())->delete();
        $request->user()->currentAccessToken()->delete();
        activity('authentication')->causedBy($request->user())->performedOn($request->user())->event('mobile_logout')->log('Logout aplikasi mobile');

        return response()->noContent();
    }
}
