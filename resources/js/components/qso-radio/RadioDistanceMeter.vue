<template>
    <svg class="radio-gauge radio-meter" viewBox="0 0 200 122" role="img" :aria-label="`Distance ${label}`">
        <path :d="scalePath" fill="none" stroke="currentColor" />
        <path :d="longHaulPath" fill="none" stroke="#b3200e" stroke-width="4" />
        <g v-for="tick in ticks" :key="tick.miles">
            <path :d="tick.path" stroke="currentColor" :stroke-width="tick.major ? 2 : 1" />
            <text v-if="tick.major" :x="tick.x" :y="tick.y" font-size="11" text-anchor="middle" v-text="String(tick.miles / 1000).replace(/^0\./, '.')" />
        </g>
        <text x="100" y="76" font-size="11" text-anchor="middle">x1000 MI</text>
        <g ref="needle" :style="{transform: `rotate(${angle}deg)`, transformOrigin: '100px 128px'}">
            <path d="M100 101V31" stroke="#1a1206" stroke-width="1.6" />
        </g>
        <rect x="0" y="99" width="200" height="23" rx="2" fill="#11100f" />
        <text x="100" y="116" font-size="15" font-weight="700" text-anchor="middle" fill="#ffd98a" v-text="label" />
    </svg>
</template>

<script>
import {formatDistance} from '../../support/qso-map/contacts.mjs';
import {needleSwing, pointOnDial, tickPath} from '../../support/qso-radio/angles.mjs';

const PIVOT = [100, 128];
const SWEEP_DEGREES = 96;
const FULL_SCALE_MILES = 12500;
// The red end of the scale, as on a signal meter.
const LONG_HAUL_MILES = 8000;
// Most contacts are under 2,000 miles, so the low end of the scale is spread out.
const SPREAD_MILES = 500;
const MAJOR_MILES = [0, 500, 1000, 2000, 4000, 8000, 12000];
const MINOR_MILES = [250, 750, 1500, 3000, 6000, 10000];
// The needle's stops, just past either end of the scale.
const PEG_DEGREES = [-53, 53];
const SWING_MS = 1700;

function angleFor(miles) {
    const share = Math.log1p(Math.min(miles, FULL_SCALE_MILES) / SPREAD_MILES)
        / Math.log1p(FULL_SCALE_MILES / SPREAD_MILES);
    return SWEEP_DEGREES * (share - 0.5);
}

function scaleArc(radius, from, to) {
    return `M${pointOnDial(PIVOT, radius, angleFor(from))}A${radius} ${radius} 0 0 1 ${pointOnDial(PIVOT, radius, angleFor(to))}`;
}

const TICKS = [...MAJOR_MILES, ...MINOR_MILES].map(miles => {
    const angle = angleFor(miles);
    const major = MAJOR_MILES.includes(miles);
    const [x, y] = pointOnDial(PIVOT, 106, angle);
    return {miles, major, x, y, path: tickPath(PIVOT, major ? 88 : 92, 98, angle)};
});

// A sprung needle showing how far away a contact was.
export default {
    name: 'RadioDistanceMeter',
    props: {
        contact: {type: Object, default: () => ({})},
    },
    data() {
        return {
            ticks: TICKS,
            scalePath: scaleArc(88, 0, FULL_SCALE_MILES),
            longHaulPath: scaleArc(85, LONG_HAUL_MILES, FULL_SCALE_MILES),
        };
    },
    computed: {
        angle() {
            return angleFor(Number(this.contact.distance ?? 0));
        },
        label() {
            return formatDistance(this.contact.distance, null, this.contact.distance_estimated);
        },
    },
    watch: {
        angle(angle) { this.swing(angle); },
    },
    methods: {
        // Runs before the needle is redrawn, so it starts from wherever the last swing got to.
        swing(angle) {
            const {needle} = this.$refs;
            const matrix = new DOMMatrix(getComputedStyle(needle).transform);
            const from = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
            this.animation?.cancel();
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            this.animation = needle.animate(
                {transform: needleSwing(from, angle, PEG_DEGREES).map(degrees => `rotate(${degrees}deg)`)},
                SWING_MS,
            );
        },
    },
};
</script>

<style>
.radio-meter {
    padding: 6px;
    background:
        linear-gradient(115deg, #fff5 0 22%, #fff0 22.5%),
        radial-gradient(ellipse at 50% 95%, #ffd98a, #ffb547 45%, #d9781c 100%);
    border: 5px solid #11100f;
    border-radius: 6px;
    box-shadow: inset 0 0 16px #7a3500aa, 0 0 0 1px #77746a, 0 0 18px #ff9a2e2e;
}
</style>
