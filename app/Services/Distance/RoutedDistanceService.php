<?php

namespace App\Services\Distance;

use Illuminate\Support\Facades\Http;

class RoutedDistanceService
{
    /**
     * @return array{kilometers: float|null, error: string|null}
     */
    public function kilometers(float $fromLat, float $fromLng, float $toLat, float $toLng): array
    {
        $response = Http::timeout(8)->get(
            sprintf(
                'https://router.project-osrm.org/route/v1/driving/%F,%F;%F,%F',
                $fromLng,
                $fromLat,
                $toLng,
                $toLat,
            ),
            [
                'overview' => 'false',
                'alternatives' => 'false',
            ],
        );

        if (! $response->successful()) {
            return [
                'kilometers' => null,
                'error' => 'Routing service is currently unavailable.',
            ];
        }

        $distanceMeters = $response->json('routes.0.distance');
        if (! is_numeric($distanceMeters)) {
            return [
                'kilometers' => null,
                'error' => 'Could not parse routed distance response.',
            ];
        }

        return [
            'kilometers' => round(((float) $distanceMeters) / 1000, 3),
            'error' => null,
        ];
    }
}
