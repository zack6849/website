<template>
    <div class="radio-tuning">
        <div>
            <div
                ref="knob"
                class="radio-vfo"
                role="slider"
                tabindex="0"
                aria-label="Tuning"
                aria-valuemin="1"
                :aria-valuemax="Math.max(count, 1)"
                :aria-valuenow="Math.max(modelValue + 1, 1)"
                :aria-valuetext="valueText"
                @keydown="onKeydown"
                @wheel="onWheel"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="grip = null"
                @pointercancel="grip = null"
            >
                <svg class="radio-vfo-skirt" viewBox="0 0 200 200" aria-hidden="true" :style="{transform: `rotate(${rotation}deg)`}">
                    <circle cx="100" cy="100" r="100" fill="#1d1c1a" />
                    <path v-for="tick in ticks" :key="tick.angle" :d="tick.path" stroke="#e8e6dc" stroke-width="1.5" />
                </svg>
                <span class="radio-knob"><span class="radio-knob-face" /></span>
                <span class="radio-vfo-dimple" :style="{transform: `rotate(${rotation}deg)`}" />
            </div>
            <div class="radio-label" aria-hidden="true">Tuning</div>
        </div>
    </div>
</template>

<script>
import {shortestTurn, tickPath} from '../../support/qso-radio/angles.mjs';

const DEGREES_PER_STEP = 12;
// Spun faster than this, the knob moves by whole frequencies, with wider steps.
const FAST_DEGREES_PER_MS = 0.45;
const DEGREES_PER_FAST_STEP = 24;
const WHEEL_PX_PER_STEP = 40;
// [steps, coarse]
const KEYS = {
    ArrowUp: [1, false], ArrowRight: [1, false], ArrowDown: [-1, false], ArrowLeft: [-1, false],
    PageUp: [1, true], PageDown: [-1, true], End: [Infinity, false], Home: [-Infinity, false],
};
const TICKS = Array.from({length: 60}, (_, index) => {
    const angle = index * 6;
    return {angle, path: tickPath([100, 100], index % 5 === 0 ? 84 : 90, 97, angle)};
});

// Clockwise tunes up in frequency, one station at a time.
export default {
    name: 'RadioTuningKnob',
    props: {
        // Station index, or -1 when the current contact has no frequency.
        modelValue: {type: Number, required: true},
        count: {type: Number, required: true},
        valueText: {type: String, default: ''},
    },
    // (steps, coarse): coarse steps are frequencies rather than stations.
    emits: ['turn'],
    data() {
        return {rotation: 0, ticks: TICKS};
    },
    created() {
        // Not reactive: gesture bookkeeping that nothing renders from.
        this.grip = null; // {angle, time, turned} while held
        this.scrolled = 0;
    },
    methods: {
        turn(steps, coarse = false, degrees = Math.sign(steps) * DEGREES_PER_STEP) {
            const atStop = steps > 0 ? this.modelValue >= this.count - 1 : this.modelValue <= 0;
            if (atStop) return;
            this.rotation += degrees;
            this.$emit('turn', steps, coarse);
        },
        onKeydown(event) {
            const key = KEYS[event.key];
            if (!key) return;
            event.preventDefault();
            this.turn(...key);
        },
        onWheel(event) {
            // Until the knob is in use, scrolling over it scrolls the page.
            if (document.activeElement !== this.$refs.knob) return;
            event.preventDefault();
            this.scrolled -= event.deltaY;
            const steps = Math.trunc(this.scrolled / WHEEL_PX_PER_STEP);
            if (steps === 0) return;
            this.scrolled -= steps * WHEEL_PX_PER_STEP;
            this.turn(steps);
        },
        angleOf(event) {
            const box = this.$refs.knob.getBoundingClientRect();
            const x = event.clientX - box.left - box.width / 2;
            const y = event.clientY - box.top - box.height / 2;
            return Math.atan2(y, x) * 180 / Math.PI;
        },
        onPointerDown(event) {
            this.$refs.knob.setPointerCapture(event.pointerId);
            this.grip = {angle: this.angleOf(event), time: event.timeStamp, turned: 0};
        },
        onPointerMove(event) {
            if (this.grip === null) return;
            const angle = this.angleOf(event);
            const moved = shortestTurn(this.grip.angle, angle);
            const fast = Math.abs(moved) / Math.max(event.timeStamp - this.grip.time, 1) > FAST_DEGREES_PER_MS;
            const stepSize = fast ? DEGREES_PER_FAST_STEP : DEGREES_PER_STEP;
            const turned = this.grip.turned + moved;
            const steps = Math.trunc(turned / stepSize);
            this.grip = {angle, time: event.timeStamp, turned: turned - steps * stepSize};
            if (steps !== 0) this.turn(steps, fast, steps * stepSize);
        },
    },
};
</script>

<style>
.radio-tuning {
    display: grid;
    align-content: center;
    text-align: center;
}

.radio-vfo {
    position: relative;
    width: min(100%, 224px);
    aspect-ratio: 1;
    margin: 12px auto 10px;
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
    box-shadow: 0 10px 18px #000a, 0 0 0 1px #0b0a09, 0 0 0 2px #7d7a6f;
}

.radio-vfo:active {
    cursor: grabbing;
}

/* The fixed index the scale turns past. */
.radio-vfo::before {
    content: "";
    position: absolute;
    top: -13px;
    left: calc(50% - 1.5px);
    width: 3px;
    height: 9px;
    background: #ff5a3c;
}

.radio-vfo > span,
.radio-vfo-skirt {
    position: absolute;
    border-radius: 50%;
}

.radio-vfo-skirt {
    inset: 0;
    width: 100%;
    height: 100%;
}

.radio-vfo .radio-knob {
    inset: 14%;
    width: auto;
    box-shadow: 0 5px 9px #000c;
}

.radio-vfo .radio-knob-face {
    inset: 9%;
}

.radio-vfo-dimple {
    inset: 22%;
}

.radio-vfo-dimple::after {
    content: "";
    position: absolute;
    top: 7%;
    left: 38%;
    width: 24%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 75%, #f1efe8, #8b887e 65%, #5f5c54);
    box-shadow: inset 0 3px 4px #0009, 0 1px 0 #fff9;
}

.radio-vfo-dimple,
.radio-vfo-skirt {
    transition: transform 0.12s;
}

@media (max-width: 1023px) {
    .radio-vfo {
        width: min(100%, 172px);
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-vfo-dimple,
    .radio-vfo-skirt {
        transition: none;
    }
}
</style>
