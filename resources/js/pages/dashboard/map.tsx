import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPinIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import type { BreadcrumbItem } from '@/types';
import type { Store } from '@/types/store';
import type { PolygonGeoJson } from '@/types/store';
import { apiRequest, MARKER_COLORS } from '@/lib/store-utils';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string;
const DEFAULT_LAT = 24.7136;
const DEFAULT_LNG = 46.6753;

type Props = { stores: Store[] };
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
                className={`absolute size-10 rounded-full border border-white/80 shadow-lg transition-transform ${isSelected ? 'scale-110' : ''}`}
                style={{ backgroundColor: `${palette.hex}26` }}
            />
            <MapPinIcon
                className={`relative z-10 size-8 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)] ${palette.pin} transition-transform ${isSelected ? 'scale-110' : ''}`}
            />
            <span
                className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full ring-2 ring-white"
                style={{ backgroundColor: palette.hex }}
            />
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded bg-black/70 px-1 text-[9px] font-semibold leading-4 text-white">
                {badge}
            </span>
        </div>
    );
}

function ActiveLocationIcon() {
    return (
        <div className="relative flex items-center justify-center">
            <span className="absolute size-11 animate-ping rounded-full bg-orange-500/30" />
            <span className="absolute size-10 rounded-full border border-white/80 bg-orange-500/15 shadow-lg" />
            <MapPinIcon className="relative z-10 size-9 text-orange-500 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]" />
            <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-orange-500 ring-2 ring-white" />
        </div>
    );
}

// ---------- Places Search Box ----------
function PlacesSearchBox({ onSelect }: { onSelect: (lat: number, lng: number, address: string) => void }) {
    const placesLib = useMapsLibrary('places');
    const inputRef = useRef<HTMLInputElement>(null);
    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;

    useEffect(() => {
        if (!placesLib || !inputRef.current) return;
        const autocomplete = new placesLib.Autocomplete(inputRef.current, {
            fields: ['geometry', 'formatted_address', 'name'],
        });
        const listener = autocomplete.addListener('place_changed', () => {
            const place = autocomplete.getPlace();
            if (!place.geometry?.location) return;
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            onSelectRef.current(lat, lng, place.formatted_address ?? place.name ?? '');
        });
        return () => google.maps.event.removeListener(listener);
    }, [placesLib]);

    return (
        <input
            ref={inputRef}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none ring-ring placeholder:text-muted-foreground focus:ring-1"
            placeholder="Search address or place…"
            type="text"
        />
    );
}

// ---------- Polygon Editor (must live inside <Map>) ----------
type PolygonEditorProps = {
    selectedStoreId: number | null;
    polygon: PolygonGeoJson | null;
    onPolygonChange: (p: PolygonGeoJson | null) => void;
};

function PolygonEditor({ selectedStoreId, polygon, onPolygonChange }: PolygonEditorProps) {
    const map = useMap();
    const mapsLib = useMapsLibrary('maps');
    const drawingLib = useMapsLibrary('drawing');
    const polyRef = useRef<google.maps.Polygon | null>(null);
    const onChangeRef = useRef(onPolygonChange);
    onChangeRef.current = onPolygonChange;
    const hasPolygon = polygon !== null;

    // Create editable polygon when store changes or polygon null↔set toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!map || !mapsLib) return;
        polyRef.current?.setMap(null);
        polyRef.current = null;
        if (!polygon) return;
        const paths = polygon.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
        const poly = new mapsLib.Polygon({
            paths, map,
            strokeColor: '#6366f1', strokeOpacity: 0.9, strokeWeight: 2,
            fillColor: '#6366f1', fillOpacity: 0.15,
            editable: true,
        });
        polyRef.current = poly;
        const sync = () => {
            const path = poly.getPath().getArray().map((pt) => [pt.lng(), pt.lat()]);
            onChangeRef.current({ type: 'Polygon', coordinates: [path] });
        };
        poly.getPath().addListener('set_at', sync);
        poly.getPath().addListener('insert_at', sync);
        poly.getPath().addListener('remove_at', sync);
        return () => { poly.setMap(null); polyRef.current = null; };
    // Re-run when store changes or polygon flips between null and non-null
    }, [map, mapsLib, selectedStoreId, hasPolygon]); // eslint-disable-line react-hooks/exhaustive-deps

    // Drawing Manager shown when no polygon exists
    useEffect(() => {
        if (!map || !drawingLib || hasPolygon) return;
        const dm = new drawingLib.DrawingManager({
            drawingControl: true,
            drawingControlOptions: {
                position: google.maps.ControlPosition.TOP_CENTER,
                drawingModes: [drawingLib.OverlayType.POLYGON],
            },
            drawingMode: null,
            polygonOptions: {
                strokeColor: '#6366f1', strokeOpacity: 0.9, strokeWeight: 2,
                fillColor: '#6366f1', fillOpacity: 0.15,
            },
        });
        dm.setMap(map);
        const listener = google.maps.event.addListener(dm, 'polygoncomplete', (drawn: google.maps.Polygon) => {
            dm.setMap(null);
            drawn.setMap(null);
            const path = drawn.getPath().getArray().map((pt) => [pt.lng(), pt.lat()]);
            onChangeRef.current({ type: 'Polygon', coordinates: [path] });
        });
        return () => { dm.setMap(null); google.maps.event.removeListener(listener); };
    }, [map, drawingLib, hasPolygon]);

    return null;
}

// ---------- Breadcrumbs ----------
const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: dashboard() },
    { title: 'Map & Stores', href: dashboard() },
];

// ---------- Inner component (already inside APIProvider) ----------
function DashboardMapInner({ stores: initialStores }: Props) {
    const [stores, setStores] = useState<Store[]>(initialStores);
    const [selectedStoreId, setSelectedStoreId] = useState<number | null>(initialStores[0]?.id ?? null);
    const [error, setError] = useState<string | null>(null);
    const [storeNumber, setStoreNumber] = useState('');
    const [storeName, setStoreName] = useState('');
    const [storeAddress, setStoreAddress] = useState('');
    const [latitude, setLatitude] = useState(DEFAULT_LAT);
    const [longitude, setLongitude] = useState(DEFAULT_LNG);
    const [polygonGeoJson, setPolygonGeoJson] = useState<PolygonGeoJson | null>(null);

    const selectedStore = useMemo(
        () => stores.find((s) => s.id === selectedStoreId) ?? null,
        [stores, selectedStoreId],
    );

    useEffect(() => {
        if (!selectedStore) return;
        setStoreNumber(selectedStore.store_number);
        setStoreName(selectedStore.name);
        setStoreAddress(selectedStore.address ?? '');
        setLatitude(selectedStore.latitude);
        setLongitude(selectedStore.longitude);
        setPolygonGeoJson(selectedStore.polygon_geojson);
    }, [selectedStore]);

    async function reloadStores() {
        const payload = await apiRequest<{ stores: Store[] }>('/stores');
        setStores(payload.stores);
    }

    async function saveStore() {
        setError(null);
        try {
            const payload = {
                store_number: storeNumber,
                name: storeName,
                latitude,
                longitude,
                address: storeAddress || null,
                polygon_geojson: polygonGeoJson,
            };
            if (selectedStore) {
                await apiRequest(`/stores/${selectedStore.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
            } else {
                const created = await apiRequest<{ store: Store }>('/stores', { method: 'POST', body: JSON.stringify(payload) });
                setSelectedStoreId(created.store.id);
            }
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to save store.');
        }
    }

    async function deleteSelectedStore() {
        if (!selectedStore) return;
        setError(null);
        try {
            await apiRequest(`/stores/${selectedStore.id}`, { method: 'DELETE' });
            setSelectedStoreId(null);
            setStoreNumber('');
            setStoreName('');
            setStoreAddress('');
            setPolygonGeoJson(null);
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to delete store.');
        }
    }
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Map & Stores" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-auto rounded-xl p-4">
                {error ? (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
                ) : null}

                <Card className="overflow-hidden pt-0">
                    <CardHeader className="border-b py-4">
                        <CardTitle>Store Map</CardTitle>
                        <CardDescription>Click the map to place a pin, drag it, search places, or use the toolbar to draw a polygon area.</CardDescription>
                        <div>
                            <a href="/public-map" target="_blank" rel="noreferrer"
                               className="text-sm font-medium text-primary underline underline-offset-4">
                                Open public map view
                            </a>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4 p-4">
                        <div className="grid gap-2">
                            <label className="text-sm font-medium">Select Store</label>
                            <select
                                className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                value={selectedStoreId ?? ''}
                                onChange={(e) => setSelectedStoreId(e.target.value ? Number(e.target.value) : null)}>
                                <option value="">New store</option>
                                {stores.map((s) => (
                                    <option key={s.id} value={s.id}>{s.store_number} - {s.name}</option>
                                ))}
                            </select>
                        </div>

                        <PlacesSearchBox
                            onSelect={(lat, lng, address) => {
                                setLatitude(lat);
                                setLongitude(lng);
                                setStoreAddress(address);
                            }}
                        />

                        <div className="h-[60vh] overflow-hidden rounded-lg border">
                            <Map
                                mapId="DEMO_MAP_ID"
                                defaultCenter={{ lat: DEFAULT_LAT, lng: DEFAULT_LNG }}
                                defaultZoom={9}
                                gestureHandling="greedy"
                                style={{ width: '100%', height: '100%' }}
                                onClick={(e) => {
                                    if (e.detail.latLng) {
                                        setLatitude(e.detail.latLng.lat);
                                        setLongitude(e.detail.latLng.lng);
                                    }
                                }}>

                                {stores.map((store, index) => {
                                    const palette = MARKER_COLORS[index % MARKER_COLORS.length];
                                    const isSelected = selectedStoreId === store.id;
                                    return (
                                        <AdvancedMarker
                                            key={store.id}
                                            position={{ lat: store.latitude, lng: store.longitude }}
                                            onClick={() => setSelectedStoreId(store.id)}
                                            zIndex={isSelected ? 10 : 1}>
                                            <StoreMarkerIcon
                                                palette={palette}
                                                isSelected={isSelected}
                                                badge={store.store_number.slice(-2)}
                                            />
                                        </AdvancedMarker>
                                    );
                                })}

                                <AdvancedMarker
                                    position={{ lat: latitude, lng: longitude }}
                                    draggable
                                    onDragEnd={(e) => {
                                        if (e.latLng) {
                                            setLatitude(e.latLng.lat);
                                            setLongitude(e.latLng.lng);
                                        }
                                    }}
                                    zIndex={20}>
                                    <ActiveLocationIcon />
                                </AdvancedMarker>

                                <PolygonEditor
                                    selectedStoreId={selectedStoreId}
                                    polygon={polygonGeoJson}
                                    onPolygonChange={setPolygonGeoJson}
                                />
                            </Map>
                        </div>

                        {polygonGeoJson ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span>Polygon defined ({polygonGeoJson.coordinates[0].length} points)</span>
                                <Button variant="ghost" size="sm" onClick={() => setPolygonGeoJson(null)}>
                                    Clear polygon
                                </Button>
                            </div>
                        ) : null}

                        <div className="grid gap-3 md:grid-cols-2">
                            <Input value={storeNumber} onChange={(e) => setStoreNumber(e.target.value)} placeholder="Store number (03795-00001)" />
                            <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Store name" />
                            <Input value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} placeholder="Address" />
                            <div className="grid grid-cols-2 gap-2">
                                <Input type="number" value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} placeholder="Latitude" />
                                <Input type="number" value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} placeholder="Longitude" />
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <Button onClick={saveStore}>{selectedStore ? 'Update Store' : 'Create Store'}</Button>
                            <Button variant="secondary" onClick={() => {
                                setSelectedStoreId(null);
                                setStoreNumber('');
                                setStoreName('');
                                setStoreAddress('');
                                setLatitude(DEFAULT_LAT);
                                setLongitude(DEFAULT_LNG);
                                setPolygonGeoJson(null);
                            }}>
                                New Store
                            </Button>
                            {selectedStore ? (
                                <Button variant="destructive" onClick={deleteSelectedStore}>Delete Store</Button>
                            ) : null}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

export default function DashboardMap(props: Props) {
    return (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['places', 'drawing']}>
            <DashboardMapInner {...props} />
        </APIProvider>
    );
}
