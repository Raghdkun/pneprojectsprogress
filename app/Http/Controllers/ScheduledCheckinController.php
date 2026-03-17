<?php

namespace App\Http\Controllers;

use App\Models\StoreScheduledCheckin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ScheduledCheckinController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'store_id' => ['required', 'integer', 'exists:stores,id'],
            'title' => ['required', 'string', 'max:255'],
            'scheduled_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:scheduled_date'],
            'notes' => ['nullable', 'string'],
        ]);

        $validated['end_date'] = $validated['end_date'] ?? $validated['scheduled_date'];

        $checkin = StoreScheduledCheckin::create($validated);

        return response()->json(['checkin' => $checkin], 201);
    }

    public function update(Request $request, StoreScheduledCheckin $scheduledCheckin): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'scheduled_date' => ['sometimes', 'date'],
            'end_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'completed_at' => ['nullable', 'date'],
        ]);

        $nextStart = $validated['scheduled_date'] ?? $scheduledCheckin->scheduled_date?->toDateString();
        $nextEnd = $validated['end_date'] ?? $scheduledCheckin->end_date?->toDateString() ?? $nextStart;

        if ($nextStart && $nextEnd && Carbon::parse($nextEnd)->lt(Carbon::parse($nextStart))) {
            return response()->json([
                'message' => 'The end date must be after or equal to the scheduled date.',
                'errors' => ['end_date' => ['The end date must be after or equal to the scheduled date.']],
            ], 422);
        }

        $validated['end_date'] = $nextEnd;

        if (array_key_exists('completed_at', $validated)) {
            $validated['completed_at'] = $validated['completed_at']
                ? Carbon::parse($validated['completed_at'])
                : null;
        }

        $scheduledCheckin->update($validated);

        return response()->json(['checkin' => $scheduledCheckin->fresh()]);
    }

    public function destroy(StoreScheduledCheckin $scheduledCheckin): JsonResponse
    {
        $scheduledCheckin->delete();

        return response()->json(['ok' => true]);
    }
}
