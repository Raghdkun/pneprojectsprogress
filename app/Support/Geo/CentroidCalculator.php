<?php

namespace App\Support\Geo;

class CentroidCalculator
{
    /**
     * @param array<string, mixed>|null $polygonGeoJson
     * @return array{lat: float, lng: float}|null
     */
    public function fromPolygonGeoJson(?array $polygonGeoJson): ?array
    {
        if (! is_array($polygonGeoJson) || ($polygonGeoJson['type'] ?? null) !== 'Polygon') {
            return null;
        }

        $coordinates = $polygonGeoJson['coordinates'] ?? null;
        if (! is_array($coordinates) || ! isset($coordinates[0]) || ! is_array($coordinates[0])) {
            return null;
        }

        /** @var array<int, array<int, float|int|string>> $ring */
        $ring = $coordinates[0];
        if (count($ring) < 3) {
            return null;
        }

        $area = 0.0;
        $centroidX = 0.0;
        $centroidY = 0.0;

        $totalPoints = count($ring);
        for ($i = 0; $i < $totalPoints; $i++) {
            $current = $ring[$i];
            $next = $ring[($i + 1) % $totalPoints];

            if (! isset($current[0], $current[1], $next[0], $next[1])) {
                continue;
            }

            $x1 = (float) $current[0];
            $y1 = (float) $current[1];
            $x2 = (float) $next[0];
            $y2 = (float) $next[1];

            $cross = ($x1 * $y2) - ($x2 * $y1);
            $area += $cross;
            $centroidX += ($x1 + $x2) * $cross;
            $centroidY += ($y1 + $y2) * $cross;
        }

        $area *= 0.5;
        if (abs($area) < 1e-12) {
            $first = $ring[0] ?? null;
            if (! is_array($first) || ! isset($first[0], $first[1])) {
                return null;
            }

            return [
                'lat' => (float) $first[1],
                'lng' => (float) $first[0],
            ];
        }

        $factor = 1 / (6 * $area);

        return [
            'lat' => $centroidY * $factor,
            'lng' => $centroidX * $factor,
        ];
    }
}
