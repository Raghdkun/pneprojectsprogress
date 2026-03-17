<?php

namespace App\Http\Controllers;

use App\Models\Store;
use Inertia\Inertia;
use Inertia\Response;

class PublicMapController extends Controller
{
    public function __invoke(): Response
    {
        $stores = Store::query()
            ->with([
                'schemaFields',
                'trackingEntries' => fn ($query) => $query->limit(200),
            ])
            ->orderBy('store_number')
            ->get();

        return Inertia::render('public/map', [
            'stores' => $stores,
        ]);
    }
}
