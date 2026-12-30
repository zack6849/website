<template>
    <div class="border border-gray-200 bg-white p-3">
        <div class="grid gap-3 lg:grid-cols-[minmax(16rem,1fr)_10rem_10rem_14rem] lg:items-end">
            <label class="block">
                <span class="block text-sm font-semibold text-gray-700">Search logbook</span>
                <input
                    v-model.trim="search"
                    type="search"
                    class="form-control mt-1 w-full"
                    placeholder="Callsign, grid, country, comments"
                />
            </label>

            <label class="block">
                <span class="block text-sm font-semibold text-gray-700">Band</span>
                <select class="form-control mt-1 w-full" v-model="band">
                    <option v-for="option in bandOptions" :value="option" :key="option" v-text="option" />
                </select>
            </label>

            <label class="block">
                <span class="block text-sm font-semibold text-gray-700">Mode</span>
                <select class="form-control mt-1 w-full" v-model="mode">
                    <option v-for="option in modeOptions" :value="option" :key="option" v-text="option" />
                </select>
            </label>

            <label class="block">
                <span class="block text-sm font-semibold text-gray-700">Sort</span>
                <select class="form-control mt-1 w-full" v-model="sort">
                    <option
                        v-for="option in sortOptions"
                        :value="option.value"
                        :key="option.value"
                        v-text="option.label"
                    />
                </select>
            </label>
        </div>
    </div>
</template>

<script>
import {ALL, SORT_OPTIONS} from '../../support/qso-map/filters.mjs';

// Lets v-model on a control read and replace one field of the filters object.
function filterField(name) {
    return {
        get() { return this.modelValue[name]; },
        set(value) { this.$emit('update:modelValue', {...this.modelValue, [name]: value}); },
    };
}

export default {
    name: 'QSOMapFilters',
    props: {
        modelValue: {type: Object, required: true},
        bands: {type: Array, required: true},
        modes: {type: Array, required: true},
    },
    emits: ['update:modelValue'],
    data() {
        return {sortOptions: SORT_OPTIONS};
    },
    computed: {
        search: filterField('search'),
        band: filterField('band'),
        mode: filterField('mode'),
        sort: filterField('sort'),
        bandOptions() {
            return [ALL, ...this.bands];
        },
        modeOptions() {
            return [ALL, ...this.modes];
        },
    },
};
</script>
