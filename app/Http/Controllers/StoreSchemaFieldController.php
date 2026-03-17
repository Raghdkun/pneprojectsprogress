<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSchemaFieldRequest;
use App\Models\Store;
use App\Models\StoreSchemaField;
use Illuminate\Http\JsonResponse;

class StoreSchemaFieldController extends Controller
{
    public function store(StoreSchemaFieldRequest $request, Store $store): JsonResponse
    {
        $field = $store->schemaFields()->create($request->validated());

        return response()->json([
            'field' => $field,
        ], 201);
    }

    public function update(StoreSchemaFieldRequest $request, StoreSchemaField $storeSchemaField): JsonResponse
    {
        $storeSchemaField->update($request->validated());

        return response()->json([
            'field' => $storeSchemaField->fresh(),
        ]);
    }

    public function destroy(StoreSchemaField $storeSchemaField): JsonResponse
    {
        $storeSchemaField->delete();

        return response()->json([
            'ok' => true,
        ]);
    }
}
