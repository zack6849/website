<template>
    <div class="radio-rotary" role="group" :aria-label="label">
        <div class="radio-label" aria-hidden="true" v-text="label" />
        <!-- Pointers can tap anywhere around the knob; the buttons serve keyboards. -->
        <div ref="ring" class="radio-rotary-ring" @click="pickNearest">
            <svg viewBox="0 0 170 150" aria-hidden="true">
                <path v-for="(option, index) in options" :key="option" :d="lineTo(index)" fill="none" stroke="var(--print)" stroke-width="1.4" />
            </svg>
            <div class="radio-knob" aria-hidden="true">
                <svg class="radio-knob-turn" viewBox="-50 -50 100 100" :style="{transform: `rotate(${angleOf(options.indexOf(modelValue))}deg)`}">
                    <circle r="49" fill="#77746b" stroke="#1b1a17" stroke-width="1.5" />
                    <path :d="gripPath" fill="#161513" stroke="#161513" stroke-width="3" stroke-linejoin="round" />
                    <path d="M0 -22V-48" stroke="#fff" stroke-width="3" />
                </svg>
                <span class="radio-knob-face" />
            </div>
            <button
                v-for="(option, index) in options"
                :key="option"
                type="button"
                :class="sideOf(index)"
                :style="positionOf(index)"
                :aria-label="option"
                :aria-pressed="option === modelValue"
                @click.stop="$emit('update:modelValue', option)"
                v-text="bandNumber(option)"
            />
        </div>
    </div>
</template>

<script>
import {bandNumber} from '../../support/qso-map/filters.mjs';
import {pointOnDial, shortestTurn} from '../../support/qso-radio/angles.mjs';

const WIDTH = 170;
const HEIGHT = 150;
const CENTER = [WIDTH / 2, 77];
// Too close to the middle to tell which option was meant.
const DEAD_ZONE = 12;
const DEGREES_PER_OPTION = 60;
const MAX_SWEEP_DEGREES = 260;

// The printed lines from the knob to each option: outwards between these distances from
// the middle, then level to its name.
const LINE_START = 42;
const LINE_ELBOW = 53;
const LINE_LEVEL = 8;
const NAME_GAP = 3;
// Within this of the middle, a name goes above its line instead of beside it.
const TOP_WIDTH = 10;
// Which way a name lies from the end of its line, as [right, down].
const SIDES = {'is-top': [0, -1], 'is-left': [-1, 0], 'is-right': [1, 0]};

// A grip with shallow scallops, drawn around 0,0.
const SCALLOPS = 10;
const GRIP_PATH = `M${Array.from({length: SCALLOPS + 1}, (_, index) => (
    pointOnDial([0, 0], 36, index * 360 / SCALLOPS)
)).join('A27 27 0 0 0 ')}Z`;

// A rotary switch with its options printed around the knob.
export default {
    name: 'RadioRotarySwitch',
    props: {
        modelValue: {type: String, required: true},
        options: {type: Array, required: true},
        label: {type: String, required: true},
    },
    emits: ['update:modelValue'],
    data() {
        return {gripPath: GRIP_PATH};
    },
    methods: {
        bandNumber,
        angleOf(index) {
            const gaps = Math.max(this.options.length - 1, 1);
            const sweep = Math.min(MAX_SWEEP_DEGREES, gaps * DEGREES_PER_OPTION);
            return sweep * (Math.max(index, 0) / gaps - 0.5);
        },
        pickNearest(event) {
            const box = this.$refs.ring.getBoundingClientRect();
            const x = (event.clientX - box.left) / box.width * WIDTH - CENTER[0];
            const y = (event.clientY - box.top) / box.height * HEIGHT - CENTER[1];
            if (Math.hypot(x, y) < DEAD_ZONE) return;
            const angle = Math.atan2(x, -y) * 180 / Math.PI;
            const turns = this.options.map((_, index) => Math.abs(shortestTurn(this.angleOf(index), angle)));
            this.$emit('update:modelValue', this.options[turns.indexOf(Math.min(...turns))]);
        },
        sideOf(index) {
            const [x] = pointOnDial([0, 0], LINE_ELBOW, this.angleOf(index));
            if (Math.abs(x) < TOP_WIDTH) return 'is-top';
            return x < 0 ? 'is-left' : 'is-right';
        },
        lineEnd(index) {
            const [x, y] = pointOnDial(CENTER, LINE_ELBOW, this.angleOf(index));
            const [right] = SIDES[this.sideOf(index)];
            // The closer a line already is to level, the less of a level part it needs.
            const level = LINE_LEVEL * Math.abs(Math.cos(this.angleOf(index) * Math.PI / 180));
            return [x + right * level, y];
        },
        lineTo(index) {
            const [start, elbow] = [LINE_START, LINE_ELBOW]
                .map(radius => pointOnDial(CENTER, radius, this.angleOf(index)));
            return `M${start}L${elbow}L${this.lineEnd(index)}`;
        },
        positionOf(index) {
            const [x, y] = this.lineEnd(index);
            const [right, down] = SIDES[this.sideOf(index)];
            return {
                left: `${(x + right * NAME_GAP) / WIDTH * 100}%`,
                top: `${(y + down * NAME_GAP) / HEIGHT * 100}%`,
            };
        },
    },
};
</script>

<style>
/* A smooth plate let into the textured panel. */
.radio-rotary {
    min-width: 0;
    padding: 9px 6px 4px;
    text-align: center;
    background: #2b2c29;
    border-radius: 6px;
    box-shadow: 0 0 0 1px #171714;
}

.radio-rotary > .radio-label {
    font-size: 15px;
}

.radio-rotary-ring {
    position: relative;
    width: 100%;
    max-width: 190px;
    aspect-ratio: 170 / 150;
    /* The lowest options end well above the bottom of the drawing. */
    margin: 0 auto -16px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
}

.radio-rotary-ring > svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
}

/* A scalloped grip on a satin skirt, with a spun-aluminium cap. The light stays put as they turn. */
.radio-knob {
    position: absolute;
    top: 51.3%;
    left: 50%;
    width: 46%;
    aspect-ratio: 1;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    box-shadow: 3px 6px 9px #0009;
}

.radio-knob > * {
    position: absolute;
    border-radius: 50%;
}

.radio-knob-turn {
    inset: 0;
    transition: transform 0.2s;
}

.radio-knob-face {
    inset: 28%;
    background:
        repeating-radial-gradient(circle, #0000 0 1px, #0000000f 1px 2px),
        conic-gradient(from 20deg, #f6f5f0, #a19e94 12%, #dddbd2 24%, #8f8c82 38%, #f1efe9 50%, #a19e94 62%, #dddbd2 74%, #8f8c82 88%, #f6f5f0);
    box-shadow: 0 0 0 1px #0b0a09, inset 0 0 3px #0008;
}

.radio-rotary-ring button {
    position: absolute;
    min-height: 24px;
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    white-space: nowrap;
    color: #e4ddcbcc;
    cursor: pointer;
}

.radio-rotary-ring button.is-top {
    transform: translate(-50%, -80%);
}

.radio-rotary-ring button.is-left {
    transform: translate(-100%, -50%);
}

.radio-rotary-ring button.is-right {
    transform: translate(0, -50%);
}

.radio-rotary-ring button:hover {
    color: #fff;
}

.radio-rotary-ring button[aria-pressed="true"] {
    font-weight: 600;
    color: #fffaea;
}

@media (min-width: 1280px) and (max-width: 1499px) {
    .radio-rotary-ring button {
        font-size: 13px;
    }
}

@media (max-width: 1023px) {
    .radio-rotary-ring button {
        font-size: 12px;
        letter-spacing: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-knob-turn {
        transition: none;
    }
}
</style>
