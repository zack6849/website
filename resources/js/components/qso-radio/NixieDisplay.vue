<template>
    <span class="nixie" :style="{'--tubes': value.length}">
        <span class="sr-only" v-text="value.trim()" />
        <span
            v-for="(character, index) in shown"
            :key="index"
            :class="isTube(character) ? 'nixie-tube' : 'nixie-point'"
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
import {ALL_SEGMENTS, letterShape} from '../../support/qso-map/segments.mjs';

const SHAPES = {
    0: 'M20 4C34 4 36 20 36 35C36 50 34 66 20 66C6 66 4 50 4 35C4 20 6 4 20 4Z',
    1: 'M20 4V66',
    2: 'M6 18C6 8 12 4 20 4C29 4 35 10 35 19C35 32 8 48 5 66H36',
    3: 'M6 5H34L19 28C30 28 36 36 36 46C36 58 29 66 19 66C11 66 6 62 4 54',
    4: 'M28 66V4L4 48H37',
    5: 'M33 4H10L7 31C11 27 15 26 20 26C30 26 36 34 36 45C36 58 29 66 19 66C11 66 6 62 4 55',
    6: 'M28 4C14 16 4 32 4 46C4 58 11 66 20 66C29 66 36 58 36 47C36 36 29 29 20 29C12 29 6 34 4 44',
    7: 'M4 4H36C26 22 17 42 15 66',
    8: 'M20 4C28 4 33 10 33 17C33 25 28 31 20 31C12 31 7 25 7 17C7 10 12 4 20 4ZM20 31C30 31 36 38 36 48C36 59 29 66 20 66C11 66 4 59 4 48C4 38 10 31 20 31Z',
    9: 'M12 66C26 54 36 38 36 24C36 12 29 4 20 4C11 4 4 12 4 23C4 34 11 41 20 41C28 41 34 36 36 26',
    ',': 'M6 64L3 72',
    '.': 'M5 65V65.1',
};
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
        unlitShapes() {
            return this.letters ? [ALL_SEGMENTS] : [SHAPES[8], SHAPES[4]];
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
            return this.letters ? letterShape(character) : SHAPES[character];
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
            let frame = 0;
            this.timer = setInterval(() => {
                frame += 1;
                const settled = frame >= FLICKER_FRAMES;
                this.shown = [...this.value].map((character, index) => {
                    const steady = settled || !this.isTube(character)
                        || index < this.value.length - FLICKERING_TUBES;
                    return steady ? character : this.scramble();
                });
                if (settled) clearInterval(this.timer);
            }, FLICKER_MS);
        },
    },
};
</script>

<style>
.nixie { display: inline-flex; align-items: stretch; padding: 0.12em 0.2em; font-size: 2.75rem; line-height: 1; background: linear-gradient(#3a0a02, #6b1503 45%, #4a0d02); border-radius: 3px; box-shadow: inset 0 0 0.35em #140200, inset 0 2px 5px #000, 0 0 0 2px #0b0a09; }
.nixie-tube { position: relative; padding: 0.17em 0.13em; border-radius: 0.24em 0.24em 0.08em 0.08em; background: repeating-linear-gradient(60deg, #0002 0 1px, #0000 1px 4px), repeating-linear-gradient(-60deg, #0002 0 1px, #0000 1px 4px), radial-gradient(ellipse at 50% 48%, #ff5a0aa6, #c22c0466 55%, #5a100222 85%); }
.nixie-tube + .nixie-tube { margin-left: 0.05em; }
/* Glass: a bright edge either side and a highlight down the left. */
.nixie-tube::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(90deg, #ffb27a4d, #fff0 9% 14%, #ffd9b838 18% 22%, #fff0 27% 90%, #ffb27a40); box-shadow: inset 0 0.06em 0.05em #ffc9a033; }
.nixie-point { padding: 0.17em 0; }
.nixie svg { display: block; width: 0.57em; height: 1em; overflow: visible; fill: none; stroke-linecap: round; stroke-linejoin: round; }
.nixie-point svg { width: 0.14em; }
.nixie-unlit { stroke: #2a0701; stroke-width: 1.2; opacity: 0.45; }
.nixie-glow { stroke: #ff7a1a; stroke-width: 6; filter: drop-shadow(0 0 4px #ff7a00) drop-shadow(0 0 11px #ff5a00); }
.nixie-core { stroke: #ffe9a8; stroke-width: 3; }
</style>
