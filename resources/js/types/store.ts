export type StoreSchemaField = {
    id: number;
    store_id: number;
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select' | 'boolean' | 'status';
    required: boolean;
    options: string[] | null;
    sort_order: number;
};

export type StoreTrackingEntry = {
    id: number;
    store_id: number;
    created_by_user_id: number | null;
    data: Record<string, unknown>;
    notes: string | null;
    created_at: string;
};

export type PolygonGeoJson = {
    type: 'Polygon';
    coordinates: number[][][];
};

export type Store = {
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

export type DistanceMode = 'geodesic' | 'routed' | 'both';

export type DistanceResult = {
    from_store_id: number;
    to_store_id: number;
    mode: DistanceMode;
    geodesic_distance_km: number | null;
    routed_distance_km: number | null;
    routed_error: string | null;
};

export type StoreAnalytics = {
    totalEntries: number;
    schemaColumns: number;
    requiredColumns: number;
    requiredFillRate: number;
    statusBreakdown: Array<{ key: string; counts: Record<string, number> }>;
    numericSummary: Array<{ key: string; min: number; max: number; avg: number }>;
};

export type ScheduledCheckin = {
    id: number;
    store_id: number;
    title: string;
    scheduled_date: string;
    end_date: string | null;
    notes: string | null;
    completed_at: string | null;
    created_at: string;
    store?: Store;
};
