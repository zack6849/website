<template>
    <div class="radio-scope">
        <div class="radio-screen">
            <slot />
            <RadioStatic v-if="hasStatic" :strong="status !== 'ready'" :signal="signal" />
        </div>
    </div>
    <div class="radio-screen-controls">
        <span class="radio-nameplate">Amateur Radio Log</span>
        <p v-if="status === 'loading'" role="status">Please wait, map loading...</p>
        <p v-else-if="status === 'failed'" role="alert">The map could not be loaded.</p>
        <button
            type="button"
            role="switch"
            class="radio-lamp"
            :class="{'is-lit': hasStatic}"
            :aria-checked="hasStatic"
            @click="toggleStatic"
        >
            Static
        </button>
    </div>
</template>

<script>
import {saveWantsStatic, wantsStatic} from '../../support/qso-radio/staticSetting.mjs';
import RadioStatic from './RadioStatic.vue';

// The picture tube, with the map in its slot, and the row of controls under it.
export default {
    name: 'RadioScreen',
    components: {RadioStatic},
    props: {
        // Of the map: loading, ready or failed.
        status: {type: String, required: true},
        // What is tuned in. A change of it causes a burst of static.
        signal: {type: String, default: null},
    },
    data() {
        return {hasStatic: wantsStatic()};
    },
    methods: {
        toggleStatic() {
            this.hasStatic = !this.hasStatic;
            saveWantsStatic(this.hasStatic);
        },
    },
};
</script>

<style>
.radio-scope {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    padding: 10px;
    background: #0b0b0a;
    /* A moulded surround stepping down to the glass, each side catching the light differently. */
    border: solid;
    border-width: 13px 14px;
    border-color: #1e1e1a #282822 #30302a #23231e;
    border-radius: 16px;
    box-shadow: 0 0 0 1px #11110f, inset 0 0 0 1px #000;
}

.radio-nameplate {
    padding: 2px 12px;
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #1b1a17;
    background: #aba89e;
    border-radius: 2px;
    box-shadow: 0 0 0 1px #1b1a17;
}

.radio-screen-controls {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    min-height: 32px;
}

.radio-screen-controls button {
    min-height: 32px;
    margin-left: auto;
    padding: 0 12px;
    background: #2c2b27;
    border-radius: 4px;
    box-shadow: 0 0 0 1px #55534a;
    cursor: pointer;
}

.radio-screen-controls button:hover {
    background: #3d3b35;
}

.radio-screen-controls p {
    font-size: 14px;
    color: #b9b6ab;
}

.radio-screen {
    --scanlines: repeating-linear-gradient(#0000 0 2px, #0005 2px 4px);
    --brightness: 1.25;
    position: relative;
    display: grid;
    flex: 1;
    border-radius: 28px / 22px;
    overflow: hidden;
}

.radio #map {
    height: auto;
    min-height: clamp(500px, 33vw, 610px);
}

/* Brighter, to make up for the light the scanlines take. */
.radio .maplibregl-canvas {
    filter: brightness(var(--brightness));
}

/* A picture tube: scanlines, and corners that fall off into the dark. Over the
   globe and its markers, but under the popup, which has to stay readable. */
.radio .maplibregl-canvas-container::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
        var(--scanlines),
        radial-gradient(ellipse at center, #0000 60%, #0009 100%);
}

/* The details are pinned across the top of the globe, out of the way of the path,
   instead of hanging off the marker. */
.radio .maplibregl-popup {
    inset: 14px 14px auto;
    max-width: none !important;
    transform: none !important;
}

.radio .maplibregl-popup-tip {
    display: none;
}

.radio .maplibregl-popup .maplibregl-popup-content {
    width: 100%;
    max-height: 170px;
    padding: 10px 14px;
    overflow-y: auto;
}

.radio .maplibregl-popup-content > div {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0 16px;
    overflow-wrap: anywhere;
}

.radio .maplibregl-popup-content > div > :is(:first-child, :last-child) {
    grid-column: 1 / -1;
}

/* Tablets and unfolded phones. */
@media (max-width: 1023px) {
    .radio-scope {
        padding: 7px;
        border-width: 8px;
    }

    /* Held close, the same lines would be far too strong. */
    .radio-screen {
        --scanlines: repeating-linear-gradient(#0000 0 2px, #0003 2px 3px);
        --brightness: 1.1;
    }

    .radio .maplibregl-popup-content > div {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .radio #map {
        min-height: 340px;
    }
}

/* Phones. */
@media (max-width: 639px) {
    .radio #map {
        height: 340px;
        min-height: 0;
    }

    .radio .maplibregl-popup {
        inset: 6px 6px auto;
    }

    .radio .maplibregl-popup .maplibregl-popup-content {
        padding: 8px 10px;
        font-size: 11px;
        line-height: 1.35;
    }

    .radio .maplibregl-popup-content > div {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0 8px;
    }
}
</style>
