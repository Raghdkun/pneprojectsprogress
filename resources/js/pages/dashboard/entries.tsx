import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { entries } from '@/routes/dashboard';
import type { BreadcrumbItem } from '@/types';
import type { Store, StoreTrackingEntry } from '@/types/store';
import { apiRequest } from '@/lib/store-utils';

type Props = { stores: Store[] };

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: dashboard() },
    { title: 'Tracking Entries', href: entries() },
];

export default function DashboardEntries({ stores: initialStores }: Props) {
    const [stores, setStores] = useState<Store[]>(initialStores);
    const [selectedStoreId, setSelectedStoreId] = useState<number | null>(initialStores[0]?.id ?? null);
    const [error, setError] = useState<string | null>(null);

    const [entryValues, setEntryValues] = useState<Record<string, string | number | boolean>>({});
    const [entryNotes, setEntryNotes] = useState('');
    const [filterFrom, setFilterFrom] = useState('');
    const [filterTo, setFilterTo] = useState('');

    const selectedStore = useMemo(
        () => stores.find((s) => s.id === selectedStoreId) ?? null,
        [stores, selectedStoreId],
    );

    useEffect(() => {
        if (!selectedStore) return;
        const defaults: Record<string, string | number | boolean> = {};
        for (const field of selectedStore.schema_fields) {
            defaults[field.key] = field.type === 'boolean' ? false : '';
        }
        setEntryValues(defaults);
    }, [selectedStore]);

    const filteredEntries = useMemo<StoreTrackingEntry[]>(() => {
        if (!selectedStore) return [];
        return selectedStore.tracking_entries.filter((entry) => {
            const date = new Date(entry.created_at);
            if (filterFrom && date < new Date(filterFrom)) return false;
            if (filterTo && date > new Date(filterTo + 'T23:59:59')) return false;
            return true;
        });
    }, [selectedStore, filterFrom, filterTo]);

    async function reloadStores() {
        const payload = await apiRequest<{ stores: Store[] }>('/stores');
        setStores(payload.stores);
    }

    async function createTrackingEntry() {
        if (!selectedStore) return;
        setError(null);
        try {
            await apiRequest(`/stores/${selectedStore.id}/tracking-entries`, {
                method: 'POST',
                body: JSON.stringify({ data: entryValues, notes: entryNotes || null }),
            });
            setEntryNotes('');
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to create entry.');
        }
    }

    async function deleteTrackingEntry(entryId: number) {
        setError(null);
        try {
            await apiRequest(`/store-tracking-entries/${entryId}`, { method: 'DELETE' });
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to delete entry.');
        }
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Tracking Entries" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-auto rounded-xl p-4">
                {error ? (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
                ) : null}

                <Card>
                    <CardHeader>
                        <CardTitle>Tracking Entries</CardTitle>
                        <CardDescription>Add and view dynamic tracking data for each store.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <label className="text-sm font-medium">Select Store</label>
                            <select
                                className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                value={selectedStoreId ?? ''}
                                onChange={(e) => setSelectedStoreId(e.target.value ? Number(e.target.value) : null)}>
                                <option value="">Select a store</option>
                                {stores.map((s) => (
                                    <option key={s.id} value={s.id}>{s.store_number} - {s.name}</option>
                                ))}
                            </select>
                        </div>

                        {selectedStore ? (
                            <>
                                {/* Entry form */}
                                <div className="grid gap-3 md:grid-cols-3">
                                    {selectedStore.schema_fields.map((field) => {
                                        const value = entryValues[field.key];
                                        if (field.type === 'boolean') {
                                            return (
                                                <label key={field.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                                                    <Checkbox
                                                        checked={Boolean(value)}
                                                        onCheckedChange={(checked) =>
                                                            setEntryValues((prev) => ({ ...prev, [field.key]: Boolean(checked) }))
                                                        }
                                                    />
                                                    {field.label}
                                                </label>
                                            );
                                        }
                                        if (field.type === 'select' || field.type === 'status') {
                                            return (
                                                <div key={field.id} className="grid gap-1">
                                                    <label className="text-sm font-medium">{field.label}</label>
                                                    <select
                                                        className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                                        value={String(value ?? '')}
                                                        onChange={(e) =>
                                                            setEntryValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                                                        }>
                                                        <option value="">Select</option>
                                                        {(field.options ?? []).map((opt) => (
                                                            <option key={opt} value={opt}>{opt}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div key={field.id} className="grid gap-1">
                                                <label className="text-sm font-medium">{field.label}</label>
                                                <Input
                                                    type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                                                    value={String(value ?? '')}
                                                    onChange={(e) =>
                                                        setEntryValues((prev) => ({
                                                            ...prev,
                                                            [field.key]: field.type === 'number' ? Number(e.target.value) : e.target.value,
                                                        }))
                                                    }
                                                />
                                            </div>
                                        );
                                    })}
                                </div>

                                <Textarea value={entryNotes} onChange={(e) => setEntryNotes(e.target.value)} placeholder="Notes" />
                                <Button onClick={createTrackingEntry}>Add Entry</Button>

                                {/* Date range filter */}
                                <div className="flex flex-wrap items-end gap-3 rounded-md border bg-muted/20 p-3">
                                    <div className="grid gap-1">
                                        <label className="text-xs font-medium text-muted-foreground">From date</label>
                                        <Input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="h-8 text-sm" />
                                    </div>
                                    <div className="grid gap-1">
                                        <label className="text-xs font-medium text-muted-foreground">To date</label>
                                        <Input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="h-8 text-sm" />
                                    </div>
                                    {(filterFrom || filterTo) ? (
                                        <Button variant="ghost" size="sm" onClick={() => { setFilterFrom(''); setFilterTo(''); }}>
                                            Clear filter
                                        </Button>
                                    ) : null}
                                    <div className="text-xs text-muted-foreground">{filteredEntries.length} of {selectedStore.tracking_entries.length} entries</div>
                                </div>

                                {/* Data table */}
                                <div className="overflow-auto rounded-md border">
                                    <table className="w-full min-w-[900px] text-sm">
                                        <thead className="bg-muted/40">
                                            <tr>
                                                <th className="px-3 py-2 text-left font-medium">Created</th>
                                                {selectedStore.schema_fields.map((field) => (
                                                    <th key={field.id} className="px-3 py-2 text-left font-medium">{field.label}</th>
                                                ))}
                                                <th className="px-3 py-2 text-left font-medium">Notes</th>
                                                <th className="px-3 py-2 text-left font-medium">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredEntries.map((entry) => (
                                                <tr key={entry.id} className="border-t">
                                                    <td className="px-3 py-2">{new Date(entry.created_at).toLocaleString()}</td>
                                                    {selectedStore.schema_fields.map((field) => (
                                                        <td key={`${entry.id}-${field.id}`} className="px-3 py-2">
                                                            {String(entry.data[field.key] ?? '')}
                                                        </td>
                                                    ))}
                                                    <td className="px-3 py-2">{entry.notes ?? ''}</td>
                                                    <td className="px-3 py-2">
                                                        <Button size="sm" variant="ghost" onClick={() => deleteTrackingEntry(entry.id)}>Delete</Button>
                                                    </td>
                                                </tr>
                                            ))}
                                            {filteredEntries.length === 0 ? (
                                                <tr>
                                                    <td colSpan={selectedStore.schema_fields.length + 3} className="px-3 py-6 text-center text-muted-foreground">
                                                        No entries found.
                                                    </td>
                                                </tr>
                                            ) : null}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground">Select a store to manage entries.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
