<?php

namespace App\Http\Requests;

use App\Models\Store;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Store|null $store */
        $store = $this->route('store');

        return [
            'store_number' => [
                'required',
                'string',
                'regex:/^\d{5}-\d{5}$/',
                Rule::unique('stores', 'store_number')->ignore($store?->id),
            ],
            'name' => ['required', 'string', 'max:150'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'address' => ['nullable', 'string', 'max:255'],
            'polygon_geojson' => ['nullable', 'array'],
            'polygon_geojson.type' => ['required_with:polygon_geojson', Rule::in(['Polygon'])],
            'polygon_geojson.coordinates' => ['required_with:polygon_geojson', 'array', 'min:1'],
        ];
    }
}
