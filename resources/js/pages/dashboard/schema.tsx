import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { dashboard } from '@/routes';
import { schema } from '@/routes/dashboard';
import type { BreadcrumbItem } from '@/types';
import type { Store, StoreSchemaField } from '@/types/store';
import { apiRequest } from '@/lib/store-utils';

type Props = { stores: Store[] };

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: dashboard() },
    { title: 'Schema Builder', href: schema() },
];

export default function DashboardSchema({ stores: initialStores }: Props) {
    const [stores, setStores] = useState<Store[]>(initialStores);
    const [selectedStoreId, setSelectedStoreId] = useState<number | null>(initialStores[0]?.id ?? null);
    const [error, setError] = useState<string | null>(null);

    const [fieldKey, setFieldKey] = useState('');
    const [fieldLabel, setFieldLabel] = useState('');
    const [fieldType, setFieldType] = useState<StoreSchemaField['type']>('text');
    const [fieldRequired, setFieldRequired] = useState(false);
    const [fieldOptions, setFieldOptions] = useState('');

    const selectedStore = stores.find((s) => s.id === selectedStoreId) ?? null;

    async function reloadStores() {
        const payload = await apiRequest<{ stores: Store[] }>('/stores');
        setStores(payload.stores);
    }

    async function createSchemaField() {
        if (!selectedStore) return;
        setError(null);
        try {
            await apiRequest(`/stores/${selectedStore.id}/schema-fields`, {
                method: 'POST',
                body: JSON.stringify({
                    key: fieldKey,
                    label: fieldLabel,
                    type: fieldType,
                    required: fieldRequired,
                    options:
                        fieldType === 'select' || fieldType === 'status'
                            ? fieldOptions.split(',').map((o) => o.trim()).filter((o) => o.length > 0)
                            : [],
                }),
            });
            setFieldKey('');
            setFieldLabel('');
            setFieldOptions('');
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to add schema field.');
        }
    }

    async function deleteSchemaField(fieldId: number) {
        setError(null);
        try {
            await apiRequest(`/store-schema-fields/${fieldId}`, { method: 'DELETE' });
            await reloadStores();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to delete schema field.');
        }
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Schema Builder" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-auto rounded-xl p-4">
                {error ? (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
                ) : null}

                <Card>
                    <CardHeader>
                        <CardTitle>Store Schema Builder</CardTitle>
                        <CardDescription>Configure custom tracking columns per store.</CardDescription>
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
                                <div className="rounded-md border bg-muted/10 p-4 space-y-3">
                                    <h4 className="text-sm font-semibold">Add New Column</h4>
                                    <div className="grid gap-2 md:grid-cols-2">
                                        <Input value={fieldKey} onChange={(e) => setFieldKey(e.target.value)} placeholder="field_key" />
                                        <Input value={fieldLabel} onChange={(e) => setFieldLabel(e.target.value)} placeholder="Field label" />
                                        <select
                                            className="h-9 rounded-md border bg-transparent px-3 text-sm"
                                            value={fieldType}
                                            onChange={(e) => setFieldType(e.target.value as StoreSchemaField['type'])}>
                                            <option value="text">Text</option>
                                            <option value="number">Number</option>
                                            <option value="date">Date</option>
                                            <option value="select">Select</option>
                                            <option value="boolean">Boolean</option>
                                            <option value="status">Status</option>
                                        </select>
                                        <Input value={fieldOptions} onChange={(e) => setFieldOptions(e.target.value)} placeholder="Options (comma-separated)" />
                                    </div>
                                    <label className="flex items-center gap-2 text-sm">
                                        <Checkbox checked={fieldRequired} onCheckedChange={(c) => setFieldRequired(Boolean(c))} />
                                        Required field
                                    </label>
                                    <Button onClick={createSchemaField}>Add Column</Button>
                                </div>

                                <div className="space-y-2">
                                    <h4 className="text-sm font-semibold">Current Columns ({selectedStore.schema_fields.length})</h4>
                                    {selectedStore.schema_fields.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No columns defined yet.</p>
                                    ) : (
                                        selectedStore.schema_fields.map((field) => (
                                            <div key={field.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                                                <div>
                                                    <span className="font-medium">{field.label}</span>
                                                    <span className="text-muted-foreground ml-2">{field.key} · {field.type}</span>
                                                    {field.required ? (
                                                        <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">required</span>
                                                    ) : null}
                                                    {field.options?.length ? (
                                                        <span className="ml-2 text-xs text-muted-foreground">[{field.options.join(', ')}]</span>
                                                    ) : null}
                                                </div>
                                                <Button size="sm" variant="ghost" onClick={() => deleteSchemaField(field.id)}>Remove</Button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground">Select a store to configure its schema.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
