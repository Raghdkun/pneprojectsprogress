import type { FeatureGroup } from 'leaflet';
import type { PolygonGeoJson, Store, StoreAnalytics } from '@/types/store';
import type { LatLngExpression } from 'leaflet';

export const DEFAULT_CENTER: LatLngExpression = [24.7136, 46.6753];

export const MARKER_COLORS = [
    { pin: 'text-rose-500', dot: 'bg-rose-500', hex: '#f43f5e' },
    { pin: 'text-sky-500', dot: 'bg-sky-500', hex: '#0ea5e9' },
    { pin: 'text-emerald-500', dot: 'bg-emerald-500', hex: '#10b981' },
    { pin: 'text-amber-500', dot: 'bg-amber-500', hex: '#f59e0b' },
    { pin: 'text-cyan-500', dot: 'bg-cyan-500', hex: '#06b6d4' },
    { pin: 'text-fuchsia-500', dot: 'bg-fuchsia-500', hex: '#d946ef' },
];

export function csrfToken(): string {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return token ?? '';
}

export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
    const method = init.method ?? 'GET';
    const needsBody = method !== 'GET' && method !== 'HEAD';

    const response = await fetch(url, {
        ...init,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrfToken(),
            ...(init.headers ?? {}),
        },
    });

    if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? `Request failed (${response.status})`);
    }

    return (await response.json()) as T;
}

export function extractPolygon(featureGroup: FeatureGroup): PolygonGeoJson | null {
    const layers = featureGroup.getLayers();

    for (const layer of layers) {
        const maybeGetLatLngs = (layer as { getLatLngs?: () => unknown }).getLatLngs;
        if (!maybeGetLatLngs) {
            continue;
        }

        const raw = maybeGetLatLngs();
        if (!Array.isArray(raw) || raw.length === 0) {
            continue;
        }

        const firstRing = raw[0];
        if (!Array.isArray(firstRing)) {
            continue;
        }

        const coordinates: number[][] = firstRing
            .map((point) => {
                if (typeof point !== 'object' || point === null) {
                    return null;
                }

                const lat = (point as { lat?: unknown }).lat;
                const lng = (point as { lng?: unknown }).lng;
                if (typeof lat !== 'number' || typeof lng !== 'number') {
                    return null;
                }

                return [lng, lat];
            })
            .filter((point): point is number[] => point !== null);

        if (coordinates.length < 3) {
            return null;
        }

        const first = coordinates[0];
        const last = coordinates[coordinates.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
            coordinates.push([first[0], first[1]]);
        }

        return {
            type: 'Polygon',
            coordinates: [coordinates],
        };
    }

    return null;
}

export function polygonToLatLngs(polygon: PolygonGeoJson | null): Array<[number, number]> {
    if (!polygon?.coordinates?.[0]) {
        return [];
    }

    return polygon.coordinates[0].map((point) => [point[1], point[0]]);
}

export function buildStoreAnalytics(store: Store | null): StoreAnalytics | null {
    if (!store) {
        return null;
    }

    const totalEntries = store.tracking_entries.length;
    const schemaColumns = store.schema_fields.length;
    const requiredColumns = store.schema_fields.filter((field) => field.required).length;

    let requiredChecks = 0;
    let requiredFilled = 0;
    const statusBreakdown: Array<{ key: string; counts: Record<string, number> }> = [];
    const numericSummary: Array<{ key: string; min: number; max: number; avg: number }> = [];

    for (const field of store.schema_fields) {
        if (field.required) {
            for (const entry of store.tracking_entries) {
                requiredChecks += 1;
                const value = entry.data[field.key];
                if (value !== null && value !== undefined && String(value).trim() !== '') {
                    requiredFilled += 1;
                }
            }
        }

        if (field.type === 'status' || field.type === 'select' || field.type === 'boolean') {
            const counts: Record<string, number> = {};
            for (const entry of store.tracking_entries) {
                const raw = entry.data[field.key];
                const key = raw === null || raw === undefined || String(raw).trim() === '' ? 'N/A' : String(raw);
                counts[key] = (counts[key] ?? 0) + 1;
            }
            statusBreakdown.push({ key: field.label, counts });
        }

        if (field.type === 'number') {
            const values = store.tracking_entries
                .map((entry) => Number(entry.data[field.key]))
                .filter((value) => Number.isFinite(value));

            if (values.length > 0) {
                const min = Math.min(...values);
                const max = Math.max(...values);
                const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
                numericSummary.push({
                    key: field.label,
                    min: Number(min.toFixed(2)),
                    max: Number(max.toFixed(2)),
                    avg: Number(avg.toFixed(2)),
                });
            }
        }
    }

    return {
        totalEntries,
        schemaColumns,
        requiredColumns,
        requiredFillRate: requiredChecks > 0 ? Number(((requiredFilled / requiredChecks) * 100).toFixed(1)) : 100,
        statusBreakdown,
        numericSummary,
    };
}
