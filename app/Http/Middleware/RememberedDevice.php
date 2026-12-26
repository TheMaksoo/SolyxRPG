<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class RememberedDevice
{
    public static function supported(Request $request): bool
    {
        return $request->isSecure() && config('session.secure') && config('session.http_only')
            && ! config('session.domain') && in_array(config('session.same_site'), ['lax', 'strict'], true);
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->hasSession()) {
            return $next($request);
        }

        $guard = Auth::guard('web');
        $user = $guard->user();
        $session = $request->session();
        $device = $session->get('auth.device');
        if (! $user || ! $device) {
            return $next($request);
        }

        // Logging out rotates the account token, including for other restored sessions.
        if (! self::supported($request) || ! $user->getRememberToken()
            || ! hash_equals($device, hash('sha256', $user->getRememberToken()))) {
            $guard->logoutCurrentDevice();
            $session->invalidate();
            $session->regenerateToken();

            return response()->json(['message' => 'Please sign in again.'], 401);
        }

        $route = $request->route()->uri();
        $linking = Str::is(['api/auth/*/redirect', 'api/auth/*/callback'], $route);
        $sensitive = $linking || Str::is(['api/gm', 'api/gm/*'], $route)
            || (! $request->isMethodSafe() && Str::is([
                'api/me', 'api/me/*', 'api/store/*', 'api/vip/*', 'api/founders/*',
                'api/characters/{character}', 'api/characters/slots/unlock', 'api/profile/*', 'api/market', 'api/market/*',
                'api/guild/*/withdraw', 'api/guild/*/members/*', 'api/battlepass/unlock',
                'api/auto-battle/purchase', 'api/auto-gather/purchase',
            ], $route));

        if ($sensitive && now()->timestamp - $session->get('auth.password_confirmed_at', 0) > 900) {
            if ($linking) {
                return redirect('/settings?confirm_password=1');
            }

            return response()->json(['message' => 'Confirm your password and try again.', 'confirm_password' => true], 423);
        }

        return $next($request);
    }
}
