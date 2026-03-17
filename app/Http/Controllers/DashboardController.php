<?php

namespace App\Http\Controllers;

use App\Models\Store;
use App\Models\StoreScheduledCheckin;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    private function loadStores()
    {
        return Store::query()
            ->with([
                'schemaFields',
                'trackingEntries' => fn ($query) => $query->latest()->limit(200),
            ])
            ->orderBy('store_number')
            ->get();
    }

    public function map(): Response
    {
        return Inertia::render('dashboard/map', [
            'stores' => $this->loadStores(),
        ]);
    }

    public function analytics(): Response
    {
        return Inertia::render('dashboard/analytics', [
            'stores' => $this->loadStores(),
        ]);
    }

    public function entries(): Response
    {
        return Inertia::render('dashboard/entries', [
            'stores' => $this->loadStores(),
        ]);
    }

    public function schema(): Response
    {
        return Inertia::render('dashboard/schema', [
            'stores' => $this->loadStores(),
        ]);
    }

    public function distance(): Response
    {
        return Inertia::render('dashboard/distance', [
            'stores' => $this->loadStores(),
        ]);
    }

    public function calendar(): Response
    {
        $checkins = StoreScheduledCheckin::with('store')
            ->orderBy('scheduled_date')
            ->get();

        return Inertia::render('dashboard/calendar', [
            'stores' => $this->loadStores(),
            'scheduledCheckins' => $checkins,
        ]);
    }
}
