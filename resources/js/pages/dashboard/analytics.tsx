import { Head } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { analytics } from '@/routes/dashboard';
import type { BreadcrumbItem } from '@/types';
import type { Store } from '@/types/store';
import { buildStoreAnalytics, MARKER_COLORS } from '@/lib/store-utils';

type Props = { stores: Store[] };

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: dashboard() },
    { title: 'Analytics', href: analytics() },
];

export default function DashboardAnalytics({ stores }: Props) {
    const [selectedStoreId, setSelectedStoreId] = useState<number | null>(stores[0]?.id ?? null);

    const selectedStore = useMemo(
        () => stores.find((s) => s.id === selectedStoreId) ?? null,
        [stores, selectedStoreId],
    );

    const analyticsData = useMemo(() => buildStoreAnalytics(selectedStore), [selectedStore]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Store Analytics" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-auto rounded-xl p-4">
                {/* All stores overview */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {stores.map((store, index) => {
                        const palette = MARKER_COLORS[index % MARKER_COLORS.length];
                        const data = buildStoreAnalytics(store);
                        const isSelected = store.id === selectedStoreId;
                        return (
                            <button
                                key={store.id}
                                type="button"
                                onClick={() => setSelectedStoreId(store.id)}
                                className={`rounded-xl border p-4 text-left transition-all ${isSelected ? 'ring-2 ring-primary' : 'hover:bg-muted/40'}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className={`inline-block size-3 rounded-full ${palette.dot}`} />
                                    <div className="font-semibold text-sm truncate">{store.store_number}</div>
                                </div>
                                <div className="text-sm text-muted-foreground truncate">{store.name}</div>
                                {data ? (
                                    <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
                                        <div className="text-muted-foreground">Entries</div>
                                        <div className="font-medium text-right">{data.totalEntries}</div>
                                        <div className="text-muted-foreground">Fill rate</div>
                                        <div className="font-medium text-right">{data.requiredFillRate}%</div>
                                        <div className="text-muted-foreground">Columns</div>
                                        <div className="font-medium text-right">{data.schemaColumns}</div>
                                    </div>
                                ) : null}
                            </button>
                        );
                    })}
                </div>

                {/* Detailed analytics for selected store */}
                {selectedStore && analyticsData ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {selectedStore.store_number} — {selectedStore.name}
                            </CardTitle>
                            <CardDescription>Live dynamic insights for this store's schema and entries.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <div className="rounded-md border bg-muted/20 p-3">
                                    <div className="text-xs text-muted-foreground">Total Entries</div>
                                    <div className="text-xl font-semibold">{analyticsData.totalEntries}</div>
                                </div>
                                <div className="rounded-md border bg-muted/20 p-3">
                                    <div className="text-xs text-muted-foreground">Schema Columns</div>
                                    <div className="text-xl font-semibold">{analyticsData.schemaColumns}</div>
                                </div>
                                <div className="rounded-md border bg-muted/20 p-3">
                                    <div className="text-xs text-muted-foreground">Required Columns</div>
                                    <div className="text-xl font-semibold">{analyticsData.requiredColumns}</div>
                                </div>
                                <div className="rounded-md border bg-muted/20 p-3">
                                    <div className="text-xs text-muted-foreground">Required Fill Rate</div>
                                    <div className="text-xl font-semibold">{analyticsData.requiredFillRate}%</div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <h4 className="text-sm font-semibold">Status and Select Breakdown</h4>
                                {analyticsData.statusBreakdown.length > 0 ? (
                                    analyticsData.statusBreakdown.map((group) => (
                                        <div key={group.key} className="rounded-md border p-3 text-sm">
                                            <div className="mb-2 font-medium">{group.key}</div>
                                            <div className="flex flex-wrap gap-2">
                                                {Object.entries(group.counts).map(([label, count]) => (
                                                    <span key={label} className="rounded-full border px-2 py-1 text-xs">
                                                        {label}: {count}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-muted-foreground">No categorical fields available.</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <h4 className="text-sm font-semibold">Numeric Summaries</h4>
                                {analyticsData.numericSummary.length > 0 ? (
                                    analyticsData.numericSummary.map((item) => (
                                        <div key={item.key} className="rounded-md border p-3 text-sm">
                                            <div className="mb-1 font-medium">{item.key}</div>
                                            <div className="grid grid-cols-3 gap-2 text-xs">
                                                <div><span className="text-muted-foreground">Min </span>{item.min}</div>
                                                <div><span className="text-muted-foreground">Max </span>{item.max}</div>
                                                <div><span className="text-muted-foreground">Avg </span>{item.avg}</div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-muted-foreground">No numeric fields available.</p>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <p className="text-sm text-muted-foreground">Select a store above to see detailed analytics.</p>
                )}
            </div>
        </AppLayout>
    );
}
