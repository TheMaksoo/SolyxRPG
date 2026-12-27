<?php

use Illuminate\Support\Facades\Route;

// Served via a route (not a static public/ file) so it always gets the correct
// application/manifest+json content-type regardless of the host webserver's own
// mime.types config — some Apache setups don't map the .webmanifest extension.
Route::get('/manifest.webmanifest', function () {
    return response()->json([
        'name' => 'Solyx RPG',
        'short_name' => 'Solyx',
        'description' => 'A free browser RPG with classes, dungeons, crafting, guilds and PvP.',
        'start_url' => '/',
        'scope' => '/',
        'display' => 'standalone',
        'orientation' => 'any',
        'background_color' => '#0b0b0c',
        'theme_color' => '#0b0b0c',
        'icons' => [
            ['src' => '/images/pwa-icon-192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
            ['src' => '/images/pwa-icon-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
        ],
    ])->header('Content-Type', 'application/manifest+json');
});

// Serve the game shell only for Vue routes. Missing pages must reach Laravel's
// 404 handler, including when someone follows a stale link from outside the game.
Route::view('/', 'welcome');
Route::view('/characters/{id}/profile', 'welcome');
Route::view('/oauth/callback', 'welcome');
Route::view('/character/create', 'welcome');
Route::view('/{page}', 'welcome')->whereIn('page', [
    'landing', 'forgot-password', 'reset-password', 'characters', 'wiki', 'terms', 'privacy',
    'level-required', 'dashboard', 'battle', 'expedition', 'quests', 'shop', 'inventory',
    'forge', 'crates', 'skills', 'world-map', 'dungeons', 'pets', 'trade-skills', 'crafting',
    'market', 'guild', 'friends', 'party', 'pvp', 'leaderboard', 'daily', 'gem-store',
    'battle-pass', 'vip', 'profile', 'admin', 'art-studio', 'inbox', 'known-bugs',
    'changelog', 'referrals', 'hall-of-founders', 'settings',
]);
