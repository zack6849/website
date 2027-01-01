<template>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-600">
        <span class="font-semibold text-gray-900">Legend</span>
        <span
            v-for="item in bands"
            :key="item.label"
            class="inline-flex items-center gap-1.5"
        >
            <span
                class="legend-band-swatch"
                :style="{backgroundColor: item.color}"
                aria-hidden="true"
            />
            <span v-text="item.label" />
        </span>
        <span class="hidden h-4 border-l border-gray-300 sm:inline-block" aria-hidden="true" />
        <span
            v-for="item in modes"
            :key="item.label"
            class="inline-flex items-center gap-1.5"
        >
            <span class="legend-mode-icon" aria-hidden="true">
                <img :src="iconUrl(item.icon)" alt="" />
            </span>
            <span v-text="item.label" />
        </span>
    </div>
</template>

<script>
import {iconUrl} from '../../support/qso-map/icons.mjs';

export default {
    name: 'QSOMapLegend',
    props: {
        // [{label, color}] from App\Enums\LogbookBand
        bands: {type: Array, required: true},
        // [{label, icon}] from App\Enums\LogbookModeGroup
        modes: {type: Array, required: true},
    },
    methods: {
        iconUrl,
    },
};
</script>

<style>
.legend-band-swatch {
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 9999px;
}

.legend-mode-icon {
    display: inline-flex;
    width: 1rem;
    height: 1rem;
    align-items: center;
    justify-content: center;
    border-radius: 9999px;
    background-color: #111827;
}

.legend-mode-icon img {
    width: 1rem;
    height: 1rem;
    display: block;
}
</style>
