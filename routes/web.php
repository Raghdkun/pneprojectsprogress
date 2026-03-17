<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PublicMapController;
use App\Http\Controllers\ScheduledCheckinController;
use App\Http\Controllers\StoreController;
use App\Http\Controllers\StoreSchemaFieldController;
use App\Http\Controllers\StoreTrackingEntryController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;

Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('home');

Route::get('public-map', PublicMapController::class)->name('public.map');
Route::get('public/stores/distance', [StoreController::class, 'distance'])->name('public.stores.distance');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'map'])->name('dashboard');
    Route::get('dashboard/analytics', [DashboardController::class, 'analytics'])->name('dashboard.analytics');
    Route::get('dashboard/entries', [DashboardController::class, 'entries'])->name('dashboard.entries');
    Route::get('dashboard/schema', [DashboardController::class, 'schema'])->name('dashboard.schema');
    Route::get('dashboard/distance', [DashboardController::class, 'distance'])->name('dashboard.distance');
    Route::get('dashboard/calendar', [DashboardController::class, 'calendar'])->name('dashboard.calendar');

    Route::post('dashboard/scheduled-checkins', [ScheduledCheckinController::class, 'store'])->name('scheduled-checkins.store');
    Route::patch('dashboard/scheduled-checkins/{scheduledCheckin}', [ScheduledCheckinController::class, 'update'])->name('scheduled-checkins.update');
    Route::delete('dashboard/scheduled-checkins/{scheduledCheckin}', [ScheduledCheckinController::class, 'destroy'])->name('scheduled-checkins.destroy');

    Route::get('stores', [StoreController::class, 'index'])->name('stores.index');
    Route::post('stores', [StoreController::class, 'store'])->name('stores.store');
    Route::patch('stores/{store}', [StoreController::class, 'update'])->name('stores.update');
    Route::delete('stores/{store}', [StoreController::class, 'destroy'])->name('stores.destroy');
    Route::get('stores/distance', [StoreController::class, 'distance'])->name('stores.distance');

    Route::post('stores/{store}/schema-fields', [StoreSchemaFieldController::class, 'store'])->name('stores.schema-fields.store');
    Route::patch('store-schema-fields/{storeSchemaField}', [StoreSchemaFieldController::class, 'update'])->name('store-schema-fields.update');
    Route::delete('store-schema-fields/{storeSchemaField}', [StoreSchemaFieldController::class, 'destroy'])->name('store-schema-fields.destroy');

    Route::post('stores/{store}/tracking-entries', [StoreTrackingEntryController::class, 'store'])->name('stores.tracking-entries.store');
    Route::patch('store-tracking-entries/{storeTrackingEntry}', [StoreTrackingEntryController::class, 'update'])->name('store-tracking-entries.update');
    Route::delete('store-tracking-entries/{storeTrackingEntry}', [StoreTrackingEntryController::class, 'destroy'])->name('store-tracking-entries.destroy');
});

require __DIR__.'/settings.php';
