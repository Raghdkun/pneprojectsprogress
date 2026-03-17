import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { distance as distanceRoute } from '@/routes/dashboard';
import type { BreadcrumbItem } from '@/types';
import type { DistanceMode, DistanceResult, Store } from '@/types/store';
import { apiRequest } from '@/lib/store-utils';

type Props = { stores: Store[] };

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: dashboard() },
    { title: 'Distance Calculator', href: distanceRoute() },
];

export default function DashboardDistance({ stores }: Props) {
    const [distanceFromId, setDistanceFromId] = useState<number | null>(null);
    const [distanceToId, setDistanceToId] = useState<number | null>(null);
    const [distanceMode, setDistanceMode] = useState<DistanceMode>('both');
    const [distanceResult, setDistanceResult] = useState<DistanceResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function calculateDistance() {
        if (!distanceFromId || !distanceToId) return;
        setError(null);
        try {
            const params = new URLSearchParams({
                from_store_id: String(distanceFromId),
                to_store_id: String(distanceToId),
                mode: distanceMode,
            });
            const payload = await apiRequest<DistanceResult>(`/stores/distance?${params.toString()}`);
            setDistanceResult(payload);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to calculate distance.');
        }
    }

    const fromStore = stores.find((s) => s.id === distanceFromId);
    const toStore = stores.find((s) => s.id === distanceToId);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Distance Calculator" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-auto rounded-xl p-4">
                {error ? (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
                ) : null}

                <Card className="max-w-xl">
                    <CardHeader>
                        <CardTitle>Distance Calculator</CardTitle>
                        <CardDescription>Centroid-based calculation for polygon stores with geodesic and routed options.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <label className="text-sm font-medium">From Store</label>
                            <select
                                className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                value={distanceFromId ?? ''}
                                onChange={(e) => { setDistanceFromId(Number(e.target.value)); setDistanceResult(null); }}>
                                <option value="">Select origin</option>
                                {stores.map((s) => (
                                    <option key={s.id} value={s.id}>{s.store_number} - {s.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <label className="text-sm font-medium">To Store</label>
                            <select
                                className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                value={distanceToId ?? ''}
                                onChange={(e) => { setDistanceToId(Number(e.target.value)); setDistanceResult(null); }}>
                                <option value="">Select destination</option>
                                {stores.map((s) => (
                                    <option key={s.id} value={s.id}>{s.store_number} - {s.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <label className="text-sm font-medium">Mode</label>
                            <select
                                className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                value={distanceMode}
                                onChange={(e) => setDistanceMode(e.target.value as DistanceMode)}>
                                <option value="geodesic">Geodesic (straight-line)</option>
                                <option value="routed">Routed (road path)</option>
                                <option value="both">Both</option>
                            </select>
                        </div>

                        <Button onClick={calculateDistance} disabled={!distanceFromId || !distanceToId}>
                            Calculate Distance
                        </Button>

                        {distanceResult ? (
                            <div className="rounded-md border bg-muted/20 p-4 space-y-3">
                                <div className="text-sm font-semibold">
                                    {fromStore?.name ?? 'Store'} → {toStore?.name ?? 'Store'}
                                </div>
                                <div className="grid gap-2 text-sm">
                                    {distanceResult.geodesic_distance_km !== null ? (
                                        <div className="flex justify-between rounded border px-3 py-2">
                                            <span className="text-muted-foreground">Geodesic distance</span>
                                            <span className="font-semibold">{distanceResult.geodesic_distance_km} km</span>
                                        </div>
                                    ) : null}
                                    {distanceResult.routed_distance_km !== null ? (
                                        <div className="flex justify-between rounded border px-3 py-2">
                                            <span className="text-muted-foreground">Routed distance</span>
                                            <span className="font-semibold">{distanceResult.routed_distance_km} km</span>
                                        </div>
                                    ) : null}
                                    {distanceResult.routed_error ? (
                                        <div className="text-destructive text-xs">{distanceResult.routed_error}</div>
                                    ) : null}
                                </div>
                            </div>
                        ) : null}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
