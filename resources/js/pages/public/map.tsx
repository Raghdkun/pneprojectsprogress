import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPinIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MARKER_COLORS } from '@/lib/store-utils';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string;

type StoreSchemaField = {
    id: number;
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select' | 'boolean' | 'status';
    required: boolean;
};

type StoreTrackingEntry = {
    id: number;
    data: Record<string, unknown>;
    notes: string | null;
    created_at: string;
};

type PolygonGeoJson = {
    type: 'Polygon';
    coordinates: number[][][];
};

type Store = {
    id: number;
    store_number: string;
    name: string;
    latitude: number;
    longitude: number;
    address: string | null;
    polygon_geojson: PolygonGeoJson | null;
    schema_fields: StoreSchemaField[];
    tracking_entries: StoreTrackingEntry[];
};

type DistanceMode = 'geodesic' | 'routed' | 'both';

type DistanceResult = {
    geodesic_distance_km: number | null;
    routed_distance_km: number | null;
    routed_error: string | null;
};

type PublicMapProps = {
    stores: Store[];
};

type MarkerPalette = (typeof MARKER_COLORS)[number];

function StoreMarkerIcon({
    palette,
    isSelected,
    badge,
}: {
    palette: MarkerPalette;
    isSelected: boolean;
    badge: string;
}) {
    return (
        <div className="relative flex items-center justify-center">
            {isSelected ? (
                <span
                    className="absolute size-11 animate-ping rounded-full"
                    style={{ backgroundColor: `${palette.hex}40` }}
                />
            ) : null}
            <span
                className={`absolute size-10 rounded-full border border-white/90 shadow-lg transition-transform ${isSelected ? 'scale-110' : ''}`}
                style={{ backgroundColor: `${palette.hex}26` }}
            />
            <MapPinIcon
                className={`relative z-10 size-8 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)] ${palette.pin} transition-transform ${isSelected ? 'scale-110' : ''}`}
            />
            <span
                className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full ring-2 ring-white"
                style={{ backgroundColor: palette.hex }}
            />
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded bg-black/75 px-1 text-[9px] font-semibold leading-4 text-white">
                {badge}
            </span>
        </div>
    );
}

// ----- SelectedPolygon: renders inside <Map> -----
function SelectedPolygon({ polygon }: { polygon: PolygonGeoJson }) {
    const map = useMap();
    const mapsLib = useMapsLibrary('maps');

    useEffect(() => {
        if (!map || !mapsLib) return;
        const paths = polygon.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
        const poly = new mapsLib.Polygon({
            paths, map,
            strokeColor: '#6366f1', strokeOpacity: 0.9, strokeWeight: 2,
            fillColor: '#6366f1', fillOpacity: 0.15,
        });
        return () => poly.setMap(null);
    }, [map, mapsLib, polygon]);

    return null;
}

// ----- PlacesSearchOverlay: floats above map, needs only APIProvider context -----
function PlacesSearchOverlay({ onSelect }: { onSelect: (lat: number, lng: number) => void }) {
    const placesLib = useMapsLibrary('places');
    const inputRef = useRef<HTMLInputElement>(null);
    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;

    useEffect(() => {
        if (!placesLib || !inputRef.current) return;
        const autocomplete = new placesLib.Autocomplete(inputRef.current, {
            fields: ['geometry', 'name'],
        });
        const listener = autocomplete.addListener('place_changed', () => {
            const place = autocomplete.getPlace();
            if (!place.geometry?.location) return;
            onSelectRef.current(place.geometry.location.lat(), place.geometry.location.lng());
        });
        return () => google.maps.event.removeListener(listener);
    }, [placesLib]);

    return (
        <div className="absolute right-4 top-4 z-[1000] w-64">
            <input
                ref={inputRef}
                className="h-9 w-full rounded-lg border border-white/30 bg-black/60 px-3 text-sm text-white shadow backdrop-blur placeholder:text-slate-300 focus:outline-none focus:ring-1 focus:ring-white/60"
                placeholder="Search city or address…"
                type="text"
            />
        </div>
    );
}

function analyticsForStore(store: Store | null) {
    if (!store) {
        return null;
    }

    const totalEntries = store.tracking_entries.length;
    const requiredFields = store.schema_fields.filter((field) => field.required);
    const requiredChecks = requiredFields.length * totalEntries;

    let requiredFilled = 0;
    for (const field of requiredFields) {
        for (const entry of store.tracking_entries) {
            const value = entry.data[field.key];
            if (value !== null && value !== undefined && String(value).trim() !== '') {
                requiredFilled += 1;
            }
        }
    }

    const fillRate = requiredChecks > 0 ? Number(((requiredFilled / requiredChecks) * 100).toFixed(1)) : 100;

    return {
        totalEntries,
        columns: store.schema_fields.length,
        required: requiredFields.length,
        fillRate,
    };
}

async function calculateDistance(
    fromId: number,
    toId: number,
    mode: DistanceMode,
): Promise<DistanceResult> {
    const params = new URLSearchParams({
        from_store_id: String(fromId),
        to_store_id: String(toId),
        mode,
    });

    const response = await fetch(`/public/stores/distance?${params.toString()}`, {
        headers: {
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error('Unable to calculate distance.');
    }

    return (await response.json()) as DistanceResult;
}

const STATUS_COLORS: Record<string, string> = {
    open: 'text-emerald-600',
    closed: 'text-rose-500',
    active: 'text-sky-600',
    inactive: 'text-amber-500',
    pending: 'text-amber-500',
};

function statusColor(value: unknown): string {
    if (typeof value !== 'string') return '';
    return STATUS_COLORS[value.toLowerCase()] ?? '';
}

function PublicMapInner({ stores }: PublicMapProps) {
    const [selectedStoreId, setSelectedStoreId] = useState<number | null>(null);
    const [panelOpen, setPanelOpen] = useState(false);
    const [distanceToId, setDistanceToId] = useState<number | null>(null);
    const [distanceMode, setDistanceMode] = useState<DistanceMode>('both');
    const [distanceResult, setDistanceResult] = useState<DistanceResult | null>(null);
    const [distanceError, setDistanceError] = useState<string | null>(null);

    const selectedStore = useMemo(
        () => stores.find((store) => store.id === selectedStoreId) ?? null,
        [stores, selectedStoreId],
    );

    const analytics = useMemo(() => analyticsForStore(selectedStore), [selectedStore]);

    function openStore(id: number) {
        setSelectedStoreId(id);
        setPanelOpen(true);
        setDistanceToId(null);
        setDistanceResult(null);
        setDistanceError(null);
    }

    return (
        <>
            <Head title="Public Store Map" />

            {/* Full-screen container */}
            <div className="fixed inset-0 overflow-hidden">

                {/* Map fills entire screen */}
                <div className="absolute inset-0">
                    <Map
                        mapId="DEMO_MAP_ID"
                        defaultCenter={{ lat: 24.7136, lng: 46.6753 }}
                        defaultZoom={8}
                        gestureHandling="greedy"
                        style={{ width: '100%', height: '100%' }}>

                        {selectedStore?.polygon_geojson ? (
                            <SelectedPolygon polygon={selectedStore.polygon_geojson} />
                        ) : null}

                        {stores.map((store, index) => {
                            const palette = MARKER_COLORS[index % MARKER_COLORS.length];
                            const isSelected = selectedStoreId === store.id;
                            return (
                                <AdvancedMarker
                                    key={store.id}
                                    position={{ lat: store.latitude, lng: store.longitude }}
                                    onClick={() => openStore(store.id)}
                                    zIndex={isSelected ? 10 : 1}>
                                    <StoreMarkerIcon
                                        palette={palette}
                                        isSelected={isSelected}
                                        badge={store.store_number.slice(-2)}
                                    />
                                </AdvancedMarker>
                            );
                        })}
                    </Map>
                </div>

                <PlacesSearchOverlay onSelect={(lat, lng) => {
                    const store = stores.find(s => Math.abs(s.latitude - lat) < 1 && Math.abs(s.longitude - lng) < 1);
                    if (store) openStore(store.id);
                }} />

                {/* Floating bottom-left overlay: title + store selector */}
                <div className="absolute bottom-4 left-4 z-[1000] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
                    <div className="rounded-xl border border-white/20 bg-black/60 px-4 py-2 backdrop-blur">
                        <h1 className="text-sm font-semibold text-white">Public Store Explorer</h1>
                        <p className="text-xs text-slate-300">Tap a marker or select a store below</p>
                    </div>
                    <select
                        className="h-9 w-full rounded-md border border-white/30 bg-black/60 px-3 text-sm text-white backdrop-blur"
                        value={selectedStoreId ?? ''}
                        onChange={(event) => {
                            const value = event.target.value;
                            if (value) openStore(Number(value));
                        }}>
                        <option value="">Select store…</option>
                        {stores.map((store) => (
                            <option key={store.id} value={store.id} className="text-black">
                                {store.store_number} – {store.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Right slide-in panel */}
                <div
                    className={`fixed right-0 top-0 z-[1050] flex h-full w-96 flex-col bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 ease-in-out ${panelOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                    {/* Panel header */}
                    <div className="flex items-start justify-between border-b p-4">
                        <div>
                            <div className="font-semibold leading-tight">
                                {selectedStore ? `${selectedStore.store_number} – ${selectedStore.name}` : 'Store details'}
                            </div>
                            <div className="mt-0.5 text-xs text-muted-foreground">
                                {selectedStore?.address ?? 'Select a marker to see details'}
                            </div>
                        </div>
                        <button
                            onClick={() => setPanelOpen(false)}
                            className="ml-2 rounded-md p-1 hover:bg-muted"
                            aria-label="Close panel">
                            <X className="size-4" />
                        </button>
                    </div>

                    {selectedStore ? (
                        <div className="flex flex-col gap-4 overflow-y-auto p-4 pb-8">
                            {/* Coordinates */}
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div className="rounded-md border p-2">
                                    <div className="text-xs text-muted-foreground">Latitude</div>
                                    <div className="font-medium">{selectedStore.latitude}</div>
                                </div>
                                <div className="rounded-md border p-2">
                                    <div className="text-xs text-muted-foreground">Longitude</div>
                                    <div className="font-medium">{selectedStore.longitude}</div>
                                </div>
                            </div>

                            {/* Analytics snapshot */}
                            {analytics ? (
                                <div className="rounded-md border p-3 text-sm">
                                    <div className="mb-2 font-semibold">Analytics Snapshot</div>
                                    <div className="grid grid-cols-2 gap-1 text-xs">
                                        <div className="text-muted-foreground">Total entries</div>
                                        <div className="font-medium">{analytics.totalEntries}</div>
                                        <div className="text-muted-foreground">Schema columns</div>
                                        <div className="font-medium">{analytics.columns}</div>
                                        <div className="text-muted-foreground">Required fill rate</div>
                                        <div className="font-medium">{analytics.fillRate}%</div>
                                    </div>
                                </div>
                            ) : null}

                            {/* Distance calculator */}
                            <div className="space-y-2 rounded-md border p-3 text-sm">
                                <div className="font-semibold">Distance Calculator</div>
                                <select
                                    className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                                    value={distanceToId ?? ''}
                                    onChange={(event) => setDistanceToId(event.target.value ? Number(event.target.value) : null)}>
                                    <option value="">Select destination store</option>
                                    {stores
                                        .filter((store) => store.id !== selectedStore.id)
                                        .map((store) => (
                                            <option key={store.id} value={store.id}>
                                                {store.store_number} – {store.name}
                                            </option>
                                        ))}
                                </select>
                                <select
                                    className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                                    value={distanceMode}
                                    onChange={(event) => setDistanceMode(event.target.value as DistanceMode)}>
                                    <option value="geodesic">Geodesic</option>
                                    <option value="routed">Routed</option>
                                    <option value="both">Both</option>
                                </select>
                                <Button
                                    size="sm"
                                    className="w-full"
                                    onClick={async () => {
                                        if (!distanceToId) return;
                                        setDistanceError(null);
                                        try {
                                            const result = await calculateDistance(selectedStore.id, distanceToId, distanceMode);
                                            setDistanceResult(result);
                                        } catch (error) {
                                            setDistanceError(error instanceof Error ? error.message : 'Unable to calculate distance.');
                                        }
                                    }}>
                                    Calculate
                                </Button>
                                {distanceResult ? (
                                    <div className="rounded-md border bg-muted/30 p-2 text-xs">
                                        {distanceResult.geodesic_distance_km !== null ? (
                                            <div>Geodesic: <span className="font-medium">{distanceResult.geodesic_distance_km} km</span></div>
                                        ) : null}
                                        {distanceResult.routed_distance_km !== null ? (
                                            <div>Routed: <span className="font-medium">{distanceResult.routed_distance_km} km</span></div>
                                        ) : null}
                                        {distanceResult.routed_error ? (
                                            <div className="text-destructive">{distanceResult.routed_error}</div>
                                        ) : null}
                                    </div>
                                ) : null}
                                {distanceError ? <div className="text-xs text-destructive">{distanceError}</div> : null}
                            </div>

                            {/* Latest Entries — labeled field cards */}
                            <div className="space-y-2 rounded-md border p-3">
                                <div className="font-semibold text-sm">Latest Entries</div>
                                {selectedStore.tracking_entries.length > 0 ? (
                                    <div className="space-y-2">
                                        {selectedStore.tracking_entries.slice(0, 8).map((entry) => (
                                            <div key={entry.id} className="rounded-md border p-3 space-y-1.5">
                                                <div className="text-xs text-muted-foreground">
                                                    {new Date(entry.created_at).toLocaleString()}
                                                </div>
                                                {selectedStore.schema_fields.length > 0 ? (
                                                    selectedStore.schema_fields.map((field) => (
                                                        <div key={field.id} className="flex items-baseline justify-between gap-2 text-sm">
                                                            <span className="shrink-0 text-xs text-muted-foreground">{field.label}</span>
                                                            <span className={`text-right font-medium ${field.type === 'status' ? statusColor(entry.data[field.key]) : ''}`}>
                                                                {entry.data[field.key] !== null && entry.data[field.key] !== undefined
                                                                    ? String(entry.data[field.key])
                                                                    : <span className="text-muted-foreground">—</span>}
                                                            </span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="text-xs text-muted-foreground">No schema fields configured.</div>
                                                )}
                                                {entry.notes ? (
                                                    <div className="border-t pt-1 text-xs text-muted-foreground">
                                                        Notes: {entry.notes}
                                                    </div>
                                                ) : null}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-sm text-muted-foreground">No entries available.</div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 text-sm text-muted-foreground">Pick a store marker from the map.</div>
                    )}
                </div>
            </div>
        </>
    );
}

export default function PublicMap(props: PublicMapProps) {
    return (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['places']}>
            <PublicMapInner {...props} />
        </APIProvider>
    );
}
