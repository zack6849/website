<template>
    <div class="radio-rotary" role="group" :aria-label="label">
        <!-- Pointers can tap anywhere around the knob; the buttons serve keyboards. -->
        <div ref="ring" class="radio-rotary-ring" @click="pickNearest">
            <svg viewBox="0 0 170 150" aria-hidden="true">
                <path v-for="(option, index) in options" :key="option" :d="tickFor(index)" stroke="#e8e6dc" stroke-width="2" />
            </svg>
            <div class="radio-knob" aria-hidden="true">
                <span class="radio-knob-turn" :style="{transform: `rotate(${angleOf(options.indexOf(modelValue))}deg)`}" />
                <span class="radio-knob-face" />
            </div>
            <button
                v-for="(option, index) in options"
                :key="option"
                type="button"
                :style="positionOf(index)"
                :aria-label="option"
                :aria-pressed="option === modelValue"
                @click.stop="$emit('update:modelValue', option)"
                v-text="bandNumber(option)"
            />
        </div>
        <div class="radio-label" aria-hidden="true" v-text="label" />
    </div>
</template>

<script>
import {bandNumber} from '../../support/qso-map/filters.mjs';
import {pointOnDial, shortestTurn, tickPath} from '../../support/qso-radio/angles.mjs';

const WIDTH = 170;
const HEIGHT = 150;
const CENTER = [WIDTH / 2, 77];
// Too close to the middle to tell which option was meant.
const DEAD_ZONE = 12;
const DEGREES_PER_OPTION = 60;
const MAX_SWEEP_DEGREES = 260;

// A rotary switch with its options printed around the knob.
export default {
    name: 'RadioRotarySwitch',
    props: {
        modelValue: {type: String, required: true},
        options: {type: Array, required: true},
        label: {type: String, required: true},
    },
    emits: ['update:modelValue'],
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
        tickFor(index) {
            return tickPath(CENTER, 40, 46, this.angleOf(index));
        },
        positionOf(index) {
            const [x, y] = pointOnDial(CENTER, 66, this.angleOf(index));
            return {left: `${x / WIDTH * 100}%`, top: `${y / HEIGHT * 100}%`};
        },
    },
};
</script>

<style>
.radio-rotary {
    min-width: 0;
    text-align: center;
}

.radio-rotary-ring {
    position: relative;
    width: 100%;
    max-width: 184px;
    aspect-ratio: 170 / 150;
    margin: 0 auto 4px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
}

/* Extends the tappable area past the labels. */
.radio-rotary-ring::before {
    content: "";
    position: absolute;
    inset: -10px -8px -6px;
}

.radio-rotary-ring svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}

.radio-rotary .radio-knob {
    position: absolute;
    top: 51.3%;
    left: 50%;
    width: 44%;
    transform: translate(-50%, -50%);
}

.radio-rotary .radio-knob-turn::after {
    content: "";
    position: absolute;
    top: 1%;
    left: calc(50% - 1.5px);
    width: 3px;
    height: 21%;
    border-radius: 1px;
    background: #fff;
}

.radio-rotary .radio-knob-face {
    inset: 23%;
}

.radio-rotary-ring button {
    position: absolute;
    min-width: 24px;
    min-height: 24px;
    font-size: clamp(10.5px, 2.9vw, 12px);
    text-transform: uppercase;
    font-weight: 700;
    color: #e8e6dc;
    cursor: pointer;
    transform: translate(-50%, -50%);
}

.radio-rotary-ring button:hover {
    color: #fff;
}

.radio-rotary-ring button[aria-pressed="true"] {
    color: #ffb057;
    text-shadow: 0 0 8px #ff8a1f;
}

@media (max-width: 767px) {
    .radio-rotary-ring button {
        font-size: 10.5px;
    }
}
</style>
