<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreRequest;
use App\Models\Store;
use App\Services\Distance\GeodesicDistanceService;
use App\Services\Distance\RoutedDistanceService;
use App\Support\Geo\CentroidCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StoreController extends Controller
{
    public function index(): JsonResponse
    {
        $stores = Store::query()
            ->with([
                'schemaFields',
                'trackingEntries' => fn ($query) => $query->limit(200),
            ])
            ->orderBy('store_number')
            ->get();

        return response()->json([
            'stores' => $stores,
        ]);
    }

    public function store(StoreRequest $request): JsonResponse
    {
        $store = Store::query()->create($request->validated());

        return response()->json([
            'store' => $store->load(['schemaFields', 'trackingEntries']),
        ], 201);
    }

    public function update(StoreRequest $request, Store $store): JsonResponse
    {
        $store->update($request->validated());

        return response()->json([
            'store' => $store->fresh()->load(['schemaFields', 'trackingEntries']),
        ]);
    }

    public function destroy(Store $store): JsonResponse
    {
        $store->delete();

        return response()->json([
            'ok' => true,
        ]);
    }

    public function distance(
        Request $request,
        GeodesicDistanceService $geodesicDistanceService,
        RoutedDistanceService $routedDistanceService,
        CentroidCalculator $centroidCalculator,
    ): JsonResponse {
        $validated = $request->validate([
            'from_store_id' => ['required', 'integer', 'exists:stores,id'],
            'to_store_id' => ['required', 'integer', 'exists:stores,id', 'different:from_store_id'],
            'mode' => ['nullable', 'in:geodesic,routed,both'],
        ]);

        $fromStore = Store::findOrFail($validated['from_store_id']);
        $toStore = Store::findOrFail($validated['to_store_id']);
        $mode = $validated['mode'] ?? 'both';

        $fromCoordinates = $centroidCalculator->fromPolygonGeoJson($fromStore->polygon_geojson)
            ?? ['lat' => $fromStore->latitude, 'lng' => $fromStore->longitude];
        $toCoordinates = $centroidCalculator->fromPolygonGeoJson($toStore->polygon_geojson)
            ?? ['lat' => $toStore->latitude, 'lng' => $toStore->longitude];

        $geodesicDistanceKm = null;
        if (in_array($mode, ['geodesic', 'both'], true)) {
            $geodesicDistanceKm = round(
                $geodesicDistanceService->kilometers(
                    $fromCoordinates['lat'],
                    $fromCoordinates['lng'],
                    $toCoordinates['lat'],
                    $toCoordinates['lng'],
                ),
                3,
            );
        }

        $routedDistanceKm = null;
        $routedError = null;
        if (in_array($mode, ['routed', 'both'], true)) {
            $routed = $routedDistanceService->kilometers(
                $fromCoordinates['lat'],
                $fromCoordinates['lng'],
                $toCoordinates['lat'],
                $toCoordinates['lng'],
            );
            $routedDistanceKm = $routed['kilometers'];
            $routedError = $routed['error'];
        }

        return response()->json([
            'from_store_id' => $fromStore->id,
            'to_store_id' => $toStore->id,
            'mode' => $mode,
            'geodesic_distance_km' => $geodesicDistanceKm,
            'routed_distance_km' => $routedDistanceKm,
            'routed_error' => $routedError,
            'from_coordinates' => $fromCoordinates,
            'to_coordinates' => $toCoordinates,
        ]);
    }
}
