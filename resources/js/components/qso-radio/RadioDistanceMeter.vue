<template>
    <svg class="radio-gauge radio-meter" viewBox="0 0 200 152" role="img" :aria-label="`Distance ${label}`">
        <path :d="scalePath" fill="none" stroke="currentColor" />
        <path :d="longHaulPath" fill="none" stroke="#a3200e" stroke-width="4" />
        <g v-for="tick in ticks" :key="tick.miles">
            <path :d="tick.path" stroke="currentColor" :stroke-width="tick.major ? 1.8 : 0.9" />
            <text v-if="tick.major" :x="tick.x" :y="tick.y" font-size="13" font-weight="500" text-anchor="middle" v-text="String(tick.miles / 1000).replace(/^0\./, '.')" />
        </g>
        <!-- To the right, where the needle seldom goes. -->
        <text font-size="10" font-weight="500" letter-spacing="0.4" text-anchor="middle">
            <tspan x="157" y="98">THOUSANDS</tspan><tspan x="157" y="110">OF MILES</tspan>
        </text>
        <g ref="needle" :style="{transform: `rotate(${angle}deg)`, transformOrigin: '100px 134px'}">
            <path d="M100 134V20" stroke="currentColor" stroke-width="1.5" />
        </g>
        <!-- The cover over the needle's pivot, with its adjusting screw. -->
        <path d="M-5 120H205V157H-5Z" fill="#11100f" />
        <text x="100" y="142" font-size="18" font-weight="500" text-anchor="middle" fill="#f3dfae" v-text="label" />
        <circle cx="182" cy="136" r="6" fill="#77746b" stroke="#000" />
        <path d="M178 139L186 133" stroke="#161513" stroke-width="1.8" />
    </svg>
</template>

<script>
import {formatDistance} from '../../support/qso-map/contacts.mjs';
import {needleSwing, pointOnDial, tickPath} from '../../support/qso-radio/angles.mjs';
import {prefersReducedMotion} from '../../support/qso-radio/motion.mjs';

const PIVOT = [100, 134];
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
    const [x, y] = pointOnDial(PIVOT, 121, angle);
    return {miles, major, x, y: y + 2, path: tickPath(PIVOT, 103, major ? 114 : 109, angle)};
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
            scalePath: scaleArc(103, 0, FULL_SCALE_MILES),
            longHaulPath: scaleArc(100, LONG_HAUL_MILES, FULL_SCALE_MILES),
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
            if (prefersReducedMotion()) return;
            this.animation = needle.animate(
                {transform: needleSwing(from, angle, PEG_DEGREES).map(degrees => `rotate(${degrees}deg)`)},
                SWING_MS,
            );
        },
    },
};
</script>

<style>
/* A cream face in a thick moulded surround. */
.radio-gauge.radio-meter {
    align-self: center;
    height: auto;
    /* Lets the cover meet the surround without a gap. */
    overflow: visible;
    background: radial-gradient(ellipse at 50% 60%, #f3dfae 30%, #d8a95c 110%);
    border: 8px solid #11100f;
    border-radius: 9px;
    box-shadow: 0 0 0 1px var(--trim), 2px 5px 8px #0008;
}
</style>
