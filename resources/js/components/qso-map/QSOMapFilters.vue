<template>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label
            v-for="field in shown"
            :key="field.name"
            class="flex items-center gap-2"
            :class="{'min-w-48 flex-1': !field.options}"
        >
            <span class="shrink-0 text-sm font-semibold text-gray-700" v-text="field.label" />
            <input
                v-if="!field.options"
                v-model.trim="search"
                type="search"
                class="w-full min-w-0 rounded border border-gray-400 bg-white px-2 py-1.5"
                placeholder="Callsign, grid, country, comments"
            />
            <select
                v-else
                class="rounded border border-gray-400 bg-white px-2 py-1.5"
                :value="modelValue[field.name]"
                @change="update(field.name, $event.target.value)"
            >
                <option v-for="option in field.options" :key="option.value" :value="option.value" v-text="option.label" />
            </select>
        </label>
    </div>
</template>

<script>
import {ALL, byWavelength, SORT_OPTIONS} from '../../support/qso-map/filters.mjs';

function asOptions(values) {
    return [ALL, ...values].map(value => ({value, label: value}));
}

// Controls for some of the filters, so that each can sit beside what it affects.
export default {
    name: 'QSOMapFilters',
    props: {
        modelValue: {type: Object, required: true},
        // Any of: search, band, mode, sort.
        fields: {type: Array, required: true},
        bands: {type: Array, default: () => []},
        modes: {type: Array, default: () => []},
    },
    emits: ['update:modelValue'],
    computed: {
        // v-model.trim leaves a space being typed alone, unlike binding the trimmed value.
        search: {
            get() { return this.modelValue.search; },
            set(value) { this.update('search', value); },
        },
        shown() {
            const controls = {
                search: {label: 'Search logbook'},
                band: {label: 'Band', options: asOptions(byWavelength(this.bands))},
                mode: {label: 'Mode', options: asOptions(this.modes)},
                sort: {label: 'Sort', options: SORT_OPTIONS},
            };
            return this.fields.map(name => ({name, ...controls[name]}));
        },
    },
    methods: {
        update(name, value) {
            this.$emit('update:modelValue', {...this.modelValue, [name]: value});
        },
    },
};
</script>
