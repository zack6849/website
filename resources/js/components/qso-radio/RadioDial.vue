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
        <div class="radio-dial-scale" aria-hidden="true">
            <i v-for="mark in marks" :key="mark.key" class="radio-dial-mark" :style="{left: percent(mark.position), height: heightOf(mark)}" />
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

const MIN_MARK_PX = 5;
const MAX_MARK_PX = 18;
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
        heightOf({count}) {
            const share = Math.log(1 + count) / Math.log(1 + this.busiest);
            return `${Math.round(MIN_MARK_PX + (MAX_MARK_PX - MIN_MARK_PX) * share)}px`;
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
            const box = this.$refs.dial.firstElementChild.getBoundingClientRect();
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
    height: 48px;
    padding: 0 26px;
    color: #1a1206;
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
    bottom: 24px;
    width: 2px;
    background: currentColor;
}

.radio-dial-divider {
    top: 6px;
    bottom: 6px;
    width: 1px;
    background: #1a120666;
}

.radio-dial-band {
    bottom: 4px;
    padding: 0 5px;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.2;
    border-radius: 2px;
}

.radio-dial-band.is-tuned {
    color: #ffd98a;
    background: #1a1206;
}

/* Stop above the band names, which the pointer would otherwise cover. */
.radio-dial-band ~ .radio-dial-pointer {
    bottom: 22px;
}

.radio-dial-band.is-empty {
    opacity: 0.6;
}

.radio-dial-tick {
    bottom: 3px;
    padding-top: 7px;
    font-size: 11px;
    font-weight: 700;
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
    inset: auto -14px 23px;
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

@media (max-width: 639px) {
    .radio-dial-band {
        padding: 0 2px;
        font-size: 11px;
    }
}

@media (max-width: 1023px) {
    .radio-dial {
        padding: 0 18px;
    }

    .radio-dial-tick {
        font-size: 10px;
    }

    .radio-dial-tick:nth-of-type(even) {
        color: #0000;
    }

    .radio-dial-tick:nth-of-type(even)::before {
        background: #1a1206;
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
