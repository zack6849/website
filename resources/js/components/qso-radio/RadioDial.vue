<template>
    <div
        ref="dial"
        class="radio-dial"
        role="slider"
        tabindex="0"
        aria-label="Tuning"
        aria-valuemin="1"
        :aria-valuemax="Math.max(count, 1)"
        :aria-valuenow="Math.max(index + 1, 1)"
        :aria-valuetext="valueText"
        @keydown="onKeydown"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="dragging = false"
        @pointercancel="dragging = false"
    >
        <span class="radio-dial-unit" aria-hidden="true" v-text="isSingle ? 'MHz' : 'METERS'" />
        <div ref="scale" class="radio-dial-scale" aria-hidden="true">
            <i v-if="!isSingle" class="radio-dial-graduations" :style="{'--bands': bands.length}" />
            <i v-for="mark in marks" :key="mark.key" class="radio-dial-mark" :style="{left: percent(mark.position), opacity: strengthOf(mark)}" />
            <template v-if="isSingle">
                <span v-for="tick in ticks" :key="tick.khz" class="radio-dial-tick" :style="{left: percent(tick.position)}" v-text="tick.label" />
            </template>
            <template v-else>
                <i v-for="index in bands.length - 1" :key="index" class="radio-dial-divider" :style="{left: percent(index / bands.length)}" />
                <span
                    v-for="(item, index) in bands"
                    :key="item.band"
                    class="radio-dial-band"
                    :class="{'is-tuned': item.band === band, 'is-empty': item.marks.length === 0}"
                    :style="{left: percent((index + 0.5) / bands.length)}"
                    v-text="bandNumber(item.band)"
                />
            </template>
            <b v-if="pointer !== null" class="radio-dial-pointer" :style="{left: percent(pointer)}" />
        </div>
    </div>
</template>

<script>
import {bandNumber} from '../../support/qso-map/filters.mjs';
import {dialRange, dialTicks} from '../../support/qso-radio/tuning.mjs';

// How faint the mark of a frequency with a single contact is, next to the busiest.
const FAINTEST_MARK = 0.4;
// Space kept clear at each end of a band when several share the dial.
const BAND_MARGIN = 0.1;
// [steps, coarse]: coarse steps are frequencies rather than contacts.
const KEYS = {
    ArrowUp: [1, false], ArrowRight: [1, false], ArrowDown: [-1, false], ArrowLeft: [-1, false],
    PageUp: [1, true], PageDown: [-1, true], End: [Infinity, false], Home: [-Infinity, false],
};

// One band's frequency scale, or several bands side by side, marked wherever
// there are contacts. Positions run from 0 to 1 across the dial.
export default {
    name: 'RadioDial',
    props: {
        // From dialBands(), lowest frequency first.
        bands: {type: Array, required: true},
        // Where the radio is tuned.
        band: {type: String, default: ''},
        khz: {type: Number, default: null},
        // The tuned contact's place in the tuning order, or -1.
        index: {type: Number, default: -1},
        count: {type: Number, default: 0},
        valueText: {type: String, default: ''},
    },
    // turn: (steps, coarse). tune: the index of the first station on the frequency picked.
    emits: ['turn', 'tune'],
    data() {
        return {dragging: false};
    },
    computed: {
        isSingle() {
            return this.bands.length === 1;
        },
        ranges() {
            return this.bands.map(({band, marks}) => dialRange(band, marks));
        },
        marks() {
            return this.bands.flatMap(({band, marks}, index) => marks.map(mark => ({
                ...mark, key: `${band}-${mark.khz}`, position: this.positionOf(index, mark.khz),
            })));
        },
        ticks() {
            if (this.ranges[0] === null) return [];
            return dialTicks(this.ranges[0]).map(khz => ({
                khz, position: this.positionOf(0, khz), label: (khz / 1000).toFixed(3).replace(/0$/, ''),
            }));
        },
        // Null while the tuned contact is not on this dial.
        pointer() {
            const index = this.bands.findIndex(({band}) => band === this.band);
            if (this.khz === null || !this.ranges[index]) return null;
            return this.positionOf(index, this.khz);
        },
        busiest() {
            return Math.max(...this.marks.map(({count}) => count));
        },
    },
    methods: {
        bandNumber,
        positionOf(index, khz) {
            const [low, high] = this.ranges[index];
            const margin = this.isSingle ? 0 : BAND_MARGIN;
            return (index + margin + (khz - low) / (high - low) * (1 - 2 * margin)) / this.bands.length;
        },
        percent(position) {
            return `${position * 100}%`;
        },
        strengthOf({count}) {
            const share = Math.log(1 + count) / Math.log(1 + this.busiest);
            return (FAINTEST_MARK + (1 - FAINTEST_MARK) * share).toFixed(2);
        },
        onKeydown(event) {
            const turn = KEYS[event.key];
            if (!turn) return;
            event.preventDefault();
            this.$emit('turn', ...turn);
        },
        onPointerDown(event) {
            this.$refs.dial.setPointerCapture(event.pointerId);
            this.dragging = true;
            this.pick(event);
        },
        onPointerMove(event) {
            if (this.dragging) this.pick(event);
        },
        pick(event) {
            if (this.marks.length === 0) return;
            const box = this.$refs.scale.getBoundingClientRect();
            const target = (event.clientX - box.left) / box.width;
            const nearest = this.marks.reduce((best, mark) => (
                Math.abs(mark.position - target) < Math.abs(best.position - target) ? mark : best
            ));
            if (nearest.khz !== this.khz) this.$emit('tune', nearest.index);
        },
    },
};
</script>

<style>
.radio-dial {
    position: relative;
    height: 50px;
    padding: 0 26px 0 62px;
    color: var(--ink);
    background: radial-gradient(ellipse at 50% 100%, #ffd98a, #ffb547 55%, #d9781c);
    border-radius: 3px;
    box-shadow: inset 0 0 12px #7a3500aa, 0 0 14px #ff9a2e33;
    cursor: pointer;
    touch-action: pan-y;
    user-select: none;
    animation: radio-lamps-warm 1.6s ease-out;
}

.radio-dial-scale {
    position: relative;
    height: 100%;
}

.radio-dial-scale > * {
    position: absolute;
    transform: translateX(-50%);
}

.radio-dial-mark {
    bottom: 27px;
    width: 1px;
    height: 15px;
    background: currentColor;
}

.radio-dial-unit {
    position: absolute;
    bottom: 5px;
    left: 9px;
    font-size: 12px;
    font-weight: 500;
}

/* Fine ruling under the baseline: ten steps to a band, the edges longer. */
.radio-dial-scale > .radio-dial-graduations {
    --step: calc(100% / var(--bands));
    inset: auto 0 21px;
    height: 6px;
    transform: none;
    background:
        repeating-linear-gradient(90deg, currentColor 0 1px, #0000 1px calc(var(--step) / 10)) 0 0 / 100% 3px no-repeat,
        repeating-linear-gradient(90deg, currentColor 0 1px, #0000 1px calc(var(--step) / 2)) 0 0 / 100% 6px no-repeat;
}

.radio-dial-divider {
    top: 6px;
    bottom: 20px;
    width: 1px;
    background: #1a120666;
}

.radio-dial-band {
    bottom: 3px;
    padding: 0 5px;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.2;
    border-radius: 2px;
}

.radio-dial-band.is-tuned {
    color: #ffd98a;
    background: var(--ink);
}

/* Stop above the band names, which the pointer would otherwise cover. */
.radio-dial-band ~ .radio-dial-pointer {
    bottom: 22px;
}

.radio-dial-band.is-empty {
    opacity: 0.6;
}

.radio-dial-tick {
    bottom: 5px;
    padding-top: 7px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
}

.radio-dial-tick::before {
    content: "";
    position: absolute;
    top: 0;
    left: calc(50% - 0.5px);
    width: 1px;
    height: 6px;
    background: currentColor;
}

.radio-dial-scale::after {
    content: "";
    position: absolute;
    inset: auto -14px 26px;
    height: 1px;
    background: currentColor;
}

.radio-dial-pointer {
    top: 0;
    bottom: 0;
    width: 2px;
    background: #c3200c;
    box-shadow: 0 0 3px #c3200c99;
    transition: left 0.25s;
}

@media (max-width: 1023px) {
    .radio-dial-band {
        padding: 0 2px;
    }

    .radio-dial-tick {
        font-size: 11px;
    }

    .radio-dial-tick:nth-of-type(even) {
        color: #0000;
    }

    .radio-dial-tick:nth-of-type(even)::before {
        background: var(--ink);
    }
}

@media (max-width: 639px) {
    .radio-dial-band {
        padding: 0;
        font-size: clamp(10.5px, 2.9vw, 12.5px);
    }

    .radio-dial {
        padding: 0 9px;
    }

    .radio-dial-unit {
        display: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-dial-pointer {
        transition: none;
    }

    .radio-dial {
        animation: none;
    }
}
</style>
