import { Head } from '@inertiajs/react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import timeGridPlugin from '@fullcalendar/timegrid';
import type { DateSelectArg, EventClickArg, EventInput } from '@fullcalendar/core';
import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { apiRequest, MARKER_COLORS } from '@/lib/store-utils';
import { calendar as calendarRoute } from '@/routes/dashboard';
import type { BreadcrumbItem } from '@/types';
import type { ScheduledCheckin, Store, StoreTrackingEntry } from '@/types/store';

type Props = {
    stores: Store[];
    scheduledCheckins: ScheduledCheckin[];
};

type CalendarMeta = {
    kind: 'visit' | 'entry';
    storeId: number;
    durationDays: number;
    visitId?: number;
    entryId?: number;
};

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Calendar', href: calendarRoute() }];

function parseDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
}

function durationDays(start: Date, end: Date): number {
    return Math.max(1, differenceInCalendarDays(end, start) + 1);
}

export default function DashboardCalendar({ stores: initialStores, scheduledCheckins: initialVisits }: Props) {
    const [stores] = useState<Store[]>(initialStores);
    const [visits, setVisits] = useState<ScheduledCheckin[]>(initialVisits);

    const [filterStoreId, setFilterStoreId] = useState<number | null>(null);
    const [showEntries, setShowEntries] = useState(true);
    const [selectedEvent, setSelectedEvent] = useState<{ event: EventInput; meta: CalendarMeta } | null>(null);

    const [visitModalOpen, setVisitModalOpen] = useState(false);
    const [visitStoreId, setVisitStoreId] = useState<number | null>(null);
    const [visitTitle, setVisitTitle] = useState('Maintenance Visit');
    const [visitStartDate, setVisitStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [visitEndDate, setVisitEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [visitNotes, setVisitNotes] = useState('');
    const [visitError, setVisitError] = useState<string | null>(null);
    const [visitSubmitting, setVisitSubmitting] = useState(false);

    const storeById = useMemo(() => new Map(stores.map((store) => [store.id, store])), [stores]);

    const storeColorHex = useMemo(() => {
        const map = new Map<number, string>();
        stores.forEach((store, index) => {
            map.set(store.id, MARKER_COLORS[index % MARKER_COLORS.length].hex);
        });
        return map;
    }, [stores]);

    const filteredVisits = useMemo(
        () => (filterStoreId === null ? visits : visits.filter((visit) => visit.store_id === filterStoreId)),
        [visits, filterStoreId],
    );

    const filteredStores = useMemo(
        () => (filterStoreId === null ? stores : stores.filter((store) => store.id === filterStoreId)),
        [stores, filterStoreId],
    );

    const calendarEvents = useMemo(() => {
        const events: EventInput[] = [];

        for (const visit of filteredVisits) {
            const start = parseDate(visit.scheduled_date);
            if (!start) continue;

            const rawEnd = parseDate(visit.end_date) ?? start;
            const end = rawEnd < start ? start : rawEnd;
            const days = durationDays(start, end);
            const color = storeColorHex.get(visit.store_id) ?? '#0ea5e9';

            events.push({
                id: `visit-${visit.id}`,
                title: `${visit.title} · ${days}d`,
                start,
                end: addDays(end, 1),
                allDay: true,
                backgroundColor: color,
                borderColor: color,
                textColor: '#ffffff',
                extendedProps: {
                    kind: 'visit',
                    storeId: visit.store_id,
                    durationDays: days,
                    visitId: visit.id,
                } satisfies CalendarMeta,
            });
        }

        if (showEntries) {
            for (const store of filteredStores) {
                const color = storeColorHex.get(store.id) ?? '#64748b';
                for (const entry of store.tracking_entries) {
                    const at = parseDate(entry.created_at);
                    if (!at) continue;

                    events.push({
                        id: `entry-${entry.id}`,
                        title: `${store.store_number} note`,
                        start: at,
                        end: at,
                        allDay: false,
                        backgroundColor: 'transparent',
                        borderColor: color,
                        textColor: color,
                        className: 'fc-note-event',
                        extendedProps: {
                            kind: 'entry',
                            storeId: store.id,
                            durationDays: 1,
                            entryId: entry.id,
                        } satisfies CalendarMeta,
                    });
                }
            }
        }

        return events;
    }, [filteredVisits, showEntries, filteredStores, storeColorHex]);

    const stats = useMemo(() => {
        const totalVisits = filteredVisits.length;
        const totalDays = filteredVisits.reduce((sum, visit) => {
            const start = parseDate(visit.scheduled_date);
            if (!start) return sum;
            const end = parseDate(visit.end_date) ?? start;
            return sum + durationDays(start, end < start ? start : end);
        }, 0);
        const activeStores = new Set(filteredVisits.map((visit) => visit.store_id)).size;

        return { totalVisits, totalDays, activeStores };
    }, [filteredVisits]);

    function openVisitModal(startDate: string, endDate?: string) {
        setVisitStoreId(filterStoreId ?? stores[0]?.id ?? null);
        setVisitTitle('Maintenance Visit');
        setVisitStartDate(startDate);
        setVisitEndDate(endDate ?? startDate);
        setVisitNotes('');
        setVisitError(null);
        setVisitModalOpen(true);
    }

    function onDateSelect(arg: DateSelectArg) {
        const start = format(arg.start, 'yyyy-MM-dd');
        const endExclusive = arg.end;
        const end = format(addDays(endExclusive, -1), 'yyyy-MM-dd');
        openVisitModal(start, end);
    }

    function onEventClick(arg: EventClickArg) {
        const meta = arg.event.extendedProps as CalendarMeta;
        const eventInput: EventInput = {
            id: arg.event.id,
            title: arg.event.title,
            start: arg.event.start ?? undefined,
            end: arg.event.end ?? undefined,
            allDay: arg.event.allDay,
        };
        setSelectedEvent({ event: eventInput, meta });
    }

    async function createVisit() {
        if (!visitStoreId || !visitTitle.trim() || !visitStartDate || !visitEndDate) {
            setVisitError('Store, title, start date, and end date are required.');
            return;
        }

        setVisitSubmitting(true);
        setVisitError(null);

        try {
            const payload = await apiRequest<{ checkin: ScheduledCheckin }>('/dashboard/scheduled-checkins', {
                method: 'POST',
                body: JSON.stringify({
                    store_id: visitStoreId,
                    title: visitTitle.trim(),
                    scheduled_date: visitStartDate,
                    end_date: visitEndDate,
                    notes: visitNotes || null,
                }),
            });
            setVisits((prev) => [...prev, payload.checkin]);
            setVisitModalOpen(false);
        } catch (error) {
            setVisitError(error instanceof Error ? error.message : 'Unable to create visit.');
        } finally {
            setVisitSubmitting(false);
        }
    }

    async function deleteVisit(visitId: number) {
        await apiRequest(`/dashboard/scheduled-checkins/${visitId}`, { method: 'DELETE' });
        setVisits((prev) => prev.filter((visit) => visit.id !== visitId));
        setSelectedEvent(null);
    }

    function renderEventContent(arg: { event: { title: string; extendedProps: CalendarMeta }; timeText: string }) {
        const meta = arg.event.extendedProps;
        if (meta.kind === 'visit') {
            return (
                <div className="fc-maint-event">
                    <span className="fc-maint-title">{arg.event.title}</span>
                </div>
            );
        }

        return (
            <div className="fc-note-wrap">
                <span className="fc-note-dot" />
                <span>{arg.timeText ? `${arg.timeText} ` : ''}{arg.event.title}</span>
            </div>
        );
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Maintenance Timeline" />

            <div className="flex flex-col gap-4 p-4 md:p-6">
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Planned Visits</div>
                        <div className="mt-1 text-2xl font-semibold">{stats.totalVisits}</div>
                    </div>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Maintenance Days</div>
                        <div className="mt-1 text-2xl font-semibold">{stats.totalDays}</div>
                    </div>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Active Stores</div>
                        <div className="mt-1 text-2xl font-semibold">{stats.activeStores}</div>
                    </div>
                </div>

                <div className="rounded-xl border bg-card p-4 shadow-sm">
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            className="h-9 rounded-md border bg-background px-3 text-sm"
                            value={filterStoreId ?? ''}
                            onChange={(event) => setFilterStoreId(event.target.value ? Number(event.target.value) : null)}>
                            <option value="">All stores</option>
                            {stores.map((store) => (
                                <option key={store.id} value={store.id}>
                                    {store.store_number} - {store.name}
                                </option>
                            ))}
                        </select>

                        <label className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
                            <input type="checkbox" checked={showEntries} onChange={(event) => setShowEntries(event.target.checked)} />
                            Show daily notes
                        </label>

                        <Button size="sm" onClick={() => openVisitModal(format(new Date(), 'yyyy-MM-dd'))}>
                            <Plus className="mr-1 size-4" />
                            Plan Visit
                        </Button>
                    </div>

                    <div className="mt-4 rounded-lg border bg-background p-2">
                        <FullCalendar
                            plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
                            initialView="dayGridMonth"
                            headerToolbar={{
                                left: 'today prev,next',
                                center: 'title',
                                right: 'dayGridMonth,timeGridWeek,listMonth',
                            }}
                            buttonText={{
                                today: 'Today',
                                month: 'Month',
                                week: 'Week',
                                list: 'Timeline',
                            }}
                            height={720}
                            events={calendarEvents}
                            selectable
                            selectMirror
                            select={onDateSelect}
                            eventClick={onEventClick}
                            eventContent={renderEventContent}
                            dayMaxEvents
                            firstDay={0}
                        />
                    </div>
                </div>
            </div>

            {selectedEvent ? (
                <div className="fixed inset-y-0 right-0 z-50 flex w-96 flex-col border-l bg-card shadow-2xl">
                    <div className="flex items-start justify-between border-b p-4">
                        <div>
                            <div className="font-semibold">{selectedEvent.event.title}</div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {(() => {
                                    const raw = selectedEvent.event.start;
                                    const start = raw instanceof Date ? raw : parseDate(typeof raw === 'string' ? raw : null);
                                    return start ? format(start, 'PPP p') : '-';
                                })()}
                            </div>
                        </div>
                        <button onClick={() => setSelectedEvent(null)} className="rounded-md p-1 hover:bg-muted" aria-label="Close panel">
                            <X className="size-4" />
                        </button>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto p-4">
                        {(() => {
                            const meta = selectedEvent.meta;
                            const store = storeById.get(meta.storeId);
                            if (!store) return null;

                            if (meta.kind === 'visit' && meta.visitId) {
                                const visit = visits.find((item) => item.id === meta.visitId);
                                if (!visit) return null;

                                const start = parseDate(visit.scheduled_date);
                                const end = parseDate(visit.end_date) ?? start;

                                return (
                                    <>
                                        <div className="rounded-md border p-3">
                                            <div className="text-xs text-muted-foreground">Store</div>
                                            <div className="font-medium">{store.store_number} - {store.name}</div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="rounded-md border p-3">
                                                <div className="text-xs text-muted-foreground">Start</div>
                                                <div className="font-medium">{start ? format(start, 'PPP') : '-'}</div>
                                            </div>
                                            <div className="rounded-md border p-3">
                                                <div className="text-xs text-muted-foreground">End</div>
                                                <div className="font-medium">{end ? format(end, 'PPP') : '-'}</div>
                                            </div>
                                        </div>

                                        <div className="rounded-md border p-3">
                                            <div className="text-xs text-muted-foreground">Duration</div>
                                            <div className="font-semibold">{meta.durationDays} day{meta.durationDays === 1 ? '' : 's'}</div>
                                        </div>

                                        {visit.notes ? <div className="rounded-md border p-3 text-sm text-muted-foreground">{visit.notes}</div> : null}

                                        <Button size="sm" variant="destructive" onClick={() => deleteVisit(visit.id)}>
                                            Delete Visit
                                        </Button>
                                    </>
                                );
                            }

                            const entry = store.tracking_entries.find((item) => item.id === meta.entryId);
                            if (!entry) return null;

                            return (
                                <>
                                    <div className="rounded-md border p-3">
                                        <div className="text-xs text-muted-foreground">Store</div>
                                        <div className="font-medium">{store.store_number} - {store.name}</div>
                                    </div>

                                    <div className="rounded-md border p-3 text-sm">
                                        <div className="mb-2 text-xs text-muted-foreground">Captured fields</div>
                                        {store.schema_fields.map((field) => (
                                            <div key={field.id} className="flex items-baseline justify-between gap-2 border-b py-1 last:border-b-0">
                                                <span className="text-xs text-muted-foreground">{field.label}</span>
                                                <span className="text-right font-medium">{String(entry.data[field.key] ?? '-')}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {entry.notes ? <div className="rounded-md border p-3 text-sm text-muted-foreground">{entry.notes}</div> : null}
                                </>
                            );
                        })()}
                    </div>
                </div>
            ) : null}

            {visitModalOpen ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="font-semibold">Plan Maintenance Visit</h2>
                                <p className="text-xs text-muted-foreground">Set how many days the team will stay at the store.</p>
                            </div>
                            <button onClick={() => setVisitModalOpen(false)} className="rounded-md p-1 hover:bg-muted" aria-label="Close">
                                <X className="size-4" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            {visitError ? (
                                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                    {visitError}
                                </div>
                            ) : null}

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium">Store</label>
                                    <select
                                        className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                                        value={visitStoreId ?? ''}
                                        onChange={(event) => setVisitStoreId(event.target.value ? Number(event.target.value) : null)}>
                                        <option value="">Select store...</option>
                                        {stores.map((store) => (
                                            <option key={store.id} value={store.id}>
                                                {store.store_number} - {store.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium">Visit Title</label>
                                    <Input value={visitTitle} onChange={(event) => setVisitTitle(event.target.value)} placeholder="e.g. Electrical maintenance" />
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium">Start Date</label>
                                    <Input type="date" value={visitStartDate} onChange={(event) => setVisitStartDate(event.target.value)} />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium">End Date</label>
                                    <Input type="date" value={visitEndDate} onChange={(event) => setVisitEndDate(event.target.value)} />
                                </div>
                            </div>

                            <div className="rounded-md border bg-muted/30 p-3 text-sm">
                                <div className="text-xs text-muted-foreground">Planned stay</div>
                                <div className="font-semibold">
                                    {(() => {
                                        const start = parseDate(visitStartDate);
                                        const end = parseDate(visitEndDate);
                                        if (!start || !end) return '-';
                                        const safeEnd = end < start ? start : end;
                                        const days = durationDays(start, safeEnd);
                                        return `${days} day${days === 1 ? '' : 's'}`;
                                    })()}
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium">Visit Notes</label>
                                <Textarea
                                    value={visitNotes}
                                    onChange={(event) => setVisitNotes(event.target.value)}
                                    rows={3}
                                    placeholder="Scope, team members, access notes..."
                                />
                            </div>

                            <Button onClick={createVisit} disabled={visitSubmitting} className="w-full">
                                {visitSubmitting ? 'Saving...' : 'Save Visit Timeline'}
                            </Button>
                        </div>
                    </div>
                </div>
            ) : null}
        </AppLayout>
    );
}
