<?php

namespace App\Http\Requests;

use App\Models\Store;
use App\Models\StoreTrackingEntry;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreTrackingEntryRequest extends FormRequest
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
        return [
            'data' => ['required', 'array'],
            'notes' => ['nullable', 'string'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $store = $this->resolveStore();
            if (! $store) {
                $validator->errors()->add('store_id', 'Store was not found for this request.');

                return;
            }

            $data = $this->input('data', []);
            foreach ($store->schemaFields as $field) {
                $value = $data[$field->key] ?? null;

                if ($field->required && ($value === null || $value === '')) {
                    $validator->errors()->add("data.{$field->key}", 'This field is required.');
                    continue;
                }

                if ($value === null || $value === '') {
                    continue;
                }

                if ($field->type === 'number' && ! is_numeric($value)) {
                    $validator->errors()->add("data.{$field->key}", 'Must be a number.');
                }

                if ($field->type === 'boolean' && ! is_bool($value)) {
                    $validator->errors()->add("data.{$field->key}", 'Must be true or false.');
                }

                if ($field->type === 'date' && strtotime((string) $value) === false) {
                    $validator->errors()->add("data.{$field->key}", 'Must be a valid date.');
                }

                if (in_array($field->type, ['select', 'status'], true) && is_array($field->options) && count($field->options) > 0) {
                    if (! in_array((string) $value, $field->options, true)) {
                        $validator->errors()->add("data.{$field->key}", 'Invalid option selected.');
                    }
                }
            }
        });
    }

    private function resolveStore(): ?Store
    {
        $store = $this->route('store');
        if ($store instanceof Store) {
            return $store->loadMissing('schemaFields');
        }

        $entry = $this->route('storeTrackingEntry');
        if ($entry instanceof StoreTrackingEntry) {
            return $entry->store()->with('schemaFields')->first();
        }

        return null;
    }
}
