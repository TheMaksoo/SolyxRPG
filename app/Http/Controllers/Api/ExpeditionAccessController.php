<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FeatureFlag;
use Illuminate\Http\Request;

class ExpeditionAccessController extends Controller
{
    /** Presentation-only gate; absence of this new flag is deliberately OFF. */
    public function __invoke(Request $request)
    {
        $user = $request->user();
        $flag = FeatureFlag::where('key', 'expedition_view')->first();

        return response()->json([
            'enabled' => $user->character !== null && $flag?->isAccessibleTo($user) === true,
        ]);
    }
}
