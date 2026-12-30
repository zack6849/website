<template>
    <span class="nixie" :style="{'--tubes': value.length}">
        <span class="sr-only" v-text="spoken" />
        <span
            v-for="(character, index) in shown"
            :key="index"
            :class="[isTube(character) ? 'nixie-tube' : 'nixie-point', {'is-off': !shapeOf(character)}]"
            aria-hidden="true"
        >
            <svg :viewBox="isTube(character) ? '0 0 40 70' : '0 0 10 70'">
                <template v-if="isTube(character)">
                    <path v-for="unlit in unlitShapes" :key="unlit" class="nixie-unlit" :d="unlit" />
                </template>
                <template v-if="shapeOf(character)">
                    <path class="nixie-glow" :d="shapeOf(character)" />
                    <path class="nixie-core" :d="shapeOf(character)" />
                </template>
            </svg>
        </span>
    </span>
</template>

<script>
import {DIGIT_SHAPES, letterShape, UNLIT_DIGIT, UNLIT_LETTER} from '../../support/qso-radio/tubeShapes.mjs';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FLICKER_FRAMES = 6;
const FLICKER_MS = 45;
const FLICKERING_TUBES = 3;

// Opacity over time. A dimmed tube shows the dark behind the glass.
const STRIKE = [0.1, 0.85, 0.25, 0.9, 0.7, 1];
const STUTTER = [1, 0.5, 0.95, 0.6, 1];
const DROOP = [1, 0.72, 0.78, 1];
const SAG = [1, 0.65, 1];
const STRIKE_MS = 800;
const STRIKE_SPREAD_MS = 500;
const STUTTER_MS = 280;
const DROOP_MS = 1600;
const SAG_MS = 300;
// How long a tube display behaves before one of its tubes acts up.
const STEADY_MIN_MS = 6000;
const STEADY_MAX_MS = 30000;

// Nixie tubes behind an orange filter. Supports 0-9, commas, points, and spaces for unlit tubes.
// With `letters`, uses segmented tubes that can spell words instead.
export default {
    name: 'NixieDisplay',
    props: {
        value: {type: String, required: true},
        letters: {type: Boolean, default: false},
    },
    data() {
        return {shown: [...this.value]};
    },
    computed: {
        // Without the padding: blanks, or a counter's leading zeros.
        spoken() {
            return this.value.trim().replace(/^[0,]+(?=\d)/, '');
        },
        unlitShapes() {
            return this.letters ? UNLIT_LETTER : UNLIT_DIGIT;
        },
    },
    watch: {
        value() { this.flicker(); },
    },
    mounted() {
        if (this.isStill()) return;
        for (const tube of this.litTubes()) {
            this.pulse(tube, STRIKE, STRIKE_MS, Math.random() * STRIKE_SPREAD_MS);
        }
        this.queueFault();
    },
    beforeUnmount() {
        clearInterval(this.timer);
        clearTimeout(this.faultTimer);
    },
    methods: {
        isTube(character) {
            return this.letters || character === ' ' || /\d/.test(character);
        },
        shapeOf(character) {
            return this.letters ? letterShape(character) : DIGIT_SHAPES[character];
        },
        // Any other character of the same kind, for the flicker.
        scramble() {
            const choices = this.letters ? ALPHABET : '0123456789';
            return choices[Math.floor(Math.random() * choices.length)];
        },
        isStill() {
            return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        },
        litTubes() {
            return [...this.$el.querySelectorAll('.nixie-tube:has(.nixie-core)')];
        },
        pulse(element, opacity, duration, delay = 0) {
            return element.animate({opacity}, {duration, delay, fill: 'backwards', easing: 'ease-in-out'});
        },
        // Now and then one tube stutters or droops, as old ones do.
        queueFault() {
            const wait = STEADY_MIN_MS + Math.random() * (STEADY_MAX_MS - STEADY_MIN_MS);
            this.faultTimer = setTimeout(() => {
                const tubes = this.litTubes();
                const tube = tubes[Math.floor(Math.random() * tubes.length)];
                if (tube && !document.hidden && !this.isStill()) {
                    if (Math.random() < 0.6) {
                        this.pulse(tube, STUTTER, STUTTER_MS);
                    } else {
                        this.pulse(tube, DROOP, DROOP_MS);
                    }
                }
                this.queueFault();
            }, wait);
        },
        flicker() {
            clearInterval(this.timer);
            if (this.isStill()) {
                this.shown = [...this.value];
                return;
            }
            // Switching digits loads the supply, so the whole display dips.
            this.sag?.cancel();
            this.sag = this.pulse(this.$el, SAG, SAG_MS);
            const characters = [...this.value];
            const flickering = characters
                .map((character, index) => index)
                .filter(index => this.isTube(characters[index]) && this.shapeOf(characters[index]))
                .slice(-FLICKERING_TUBES);
            let frame = 0;
            this.timer = setInterval(() => {
                frame += 1;
                const settled = frame >= FLICKER_FRAMES;
                this.shown = characters.map((character, index) => (
                    settled || !flickering.includes(index) ? character : this.scramble()
                ));
                if (settled) clearInterval(this.timer);
            }, FLICKER_MS);
        },
    },
};
</script>

<style>
.nixie {
    display: inline-flex;
    align-items: stretch;
    padding: 0.12em 0.2em;
    font-size: 2.75rem;
    line-height: 1;
    background: linear-gradient(#3a0a02, #6b1503 45%, #4a0d02);
    border-radius: 3px;
    box-shadow: inset 0 0 0.35em #140200, inset 0 2px 5px #000, 0 0 0 2px #0b0a09;
}

.nixie-tube {
    padding: 0.17em 0.13em;
    border-radius: 0.24em 0.24em 0.08em 0.08em;
    background:
        repeating-linear-gradient(60deg, #0002 0 1px, #0000 1px 4px),
        repeating-linear-gradient(-60deg, #0002 0 1px, #0000 1px 4px),
        radial-gradient(ellipse at 50% 48%, #ff5a0aa6, #c22c0466 55%, #5a100222 85%);
}

.nixie-tube.is-off {
    background: #1c0602b3;
}

.nixie-tube + .nixie-tube {
    margin-left: 0.05em;
}

.nixie-point {
    padding: 0.17em 0;
}

.nixie svg {
    display: block;
    width: 0.57em;
    height: 1em;
    overflow: visible;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.nixie-point svg {
    width: 0.14em;
}

.nixie-unlit {
    stroke: #2a0701;
    stroke-width: 1.2;
    opacity: 0.45;
}

.nixie-glow {
    stroke: #ff7a1a;
    stroke-width: 6;
    filter: drop-shadow(0 0 4px #ff7a00) drop-shadow(0 0 11px #ff5a00);
}

.nixie-core {
    stroke: #ffe9a8;
    stroke-width: 3;
}
</style>
