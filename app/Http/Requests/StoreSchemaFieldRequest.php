<?php

namespace App\Http\Requests;

use App\Models\Store;
use App\Models\StoreSchemaField;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSchemaFieldRequest extends FormRequest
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
        /** @var StoreSchemaField|null $storeSchemaField */
        $storeSchemaField = $this->route('storeSchemaField');

        $storeId = $store?->id ?? $storeSchemaField?->store_id;

        return [
            'key' => [
                'required',
                'string',
                'alpha_dash',
                'max:50',
                Rule::unique('store_schema_fields', 'key')
                    ->where(fn ($query) => $query->where('store_id', $storeId))
                    ->ignore($storeSchemaField?->id),
            ],
            'label' => ['required', 'string', 'max:100'],
            'type' => ['required', Rule::in(['text', 'number', 'date', 'select', 'boolean', 'status'])],
            'required' => ['nullable', 'boolean'],
            'options' => ['nullable', 'array'],
            'options.*' => ['string', 'max:100'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
