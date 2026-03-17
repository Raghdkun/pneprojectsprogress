<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreTrackingEntryRequest;
use App\Models\Store;
use App\Models\StoreTrackingEntry;
use Illuminate\Http\JsonResponse;

class StoreTrackingEntryController extends Controller
{
    public function store(StoreTrackingEntryRequest $request, Store $store): JsonResponse
    {
        $entry = $store->trackingEntries()->create([
            ...$request->validated(),
            'created_by_user_id' => $request->user()?->id,
        ]);

        return response()->json([
            'entry' => $entry,
        ], 201);
    }

    public function update(StoreTrackingEntryRequest $request, StoreTrackingEntry $storeTrackingEntry): JsonResponse
    {
        $storeTrackingEntry->update($request->validated());

        return response()->json([
            'entry' => $storeTrackingEntry->fresh(),
        ]);
    }

    public function destroy(StoreTrackingEntry $storeTrackingEntry): JsonResponse
    {
        $storeTrackingEntry->delete();

        return response()->json([
            'ok' => true,
        ]);
    }
}
