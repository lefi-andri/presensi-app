<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PushDevice;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class PushDeviceController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate(['token' => ['required', 'string', 'max:255', 'regex:/\A(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]\z/']]);
        $session = $request->user()->currentAccessToken();
        abort_unless($session instanceof PersonalAccessToken, 403);
        PushDevice::upsert([[
            'token' => $data['token'], 'user_id' => $request->user()->id, 'personal_access_token_id' => $session->id,
            'created_at' => now('UTC'), 'updated_at' => now('UTC'),
        ]], ['token'], ['user_id', 'personal_access_token_id', 'updated_at']);

        return response()->noContent();
    }

    public function destroy(Request $request)
    {
        $data = $request->validate(['token' => ['required', 'string', 'max:255']]);
        PushDevice::where('user_id', $request->user()->id)->where('personal_access_token_id', $request->user()->currentAccessToken()->getKey())
            ->where('token', $data['token'])->delete();

        return response()->noContent();
    }
}
