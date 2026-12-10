<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountApproved
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || $user->isApproved() || $request->routeIs('logout')) {
            return $next($request);
        }
        if ($request->is('api/*')) {
            return response()->json(['message' => $user->registrationMessage(), 'code' => 'account_not_approved'], 403);
        }
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return to_route('login')->with('status', $user->registrationMessage());
    }
}
