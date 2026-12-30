<template>
    <div class="radio-gauges">
        <svg viewBox="0 0 200 122" role="img" :aria-label="`Distance ${distanceLabel}`">
            <path :d="scalePath" fill="none" stroke="currentColor" />
            <path :d="longHaulPath" fill="none" stroke="#b3200e" stroke-width="4" />
            <g v-for="tick in distanceTicks" :key="tick.miles">
                <path :d="tick.path" stroke="currentColor" :stroke-width="tick.major ? 2 : 1" />
                <text v-if="tick.major" :x="tick.x" :y="tick.y" font-size="11" text-anchor="middle" v-text="String(tick.miles / 1000).replace(/^0\./, '.')" />
            </g>
            <text x="100" y="76" font-size="11" text-anchor="middle">x1000 MI</text>
            <g ref="meterNeedle" :style="{transform: `rotate(${distanceAngle}deg)`, transformOrigin: '100px 128px'}">
                <path d="M100 101V31" stroke="#1a1206" stroke-width="1.6" />
            </g>
            <rect x="0" y="99" width="200" height="23" rx="2" fill="#11100f" />
            <text x="100" y="116" font-size="15" font-weight="700" text-anchor="middle" fill="#ffd98a" v-text="distanceLabel" />
        </svg>
        <svg class="radio-compass" viewBox="0 0 200 200" role="img" :aria-label="bearingLabel">
            <defs>
                <radialGradient id="radio-compass-face" cy="0.85" r="0.95">
                    <stop offset="0" stop-color="#ffd98a" /><stop offset="0.5" stop-color="#ffb547" /><stop offset="1" stop-color="#d9781c" />
                </radialGradient>
                <linearGradient id="radio-compass-bezel" x2="0.4" y2="1">
                    <stop offset="0" stop-color="#8d8a80" /><stop offset="0.35" stop-color="#2c2b27" /><stop offset="1" stop-color="#11100f" />
                </linearGradient>
                <radialGradient id="radio-compass-hub" cx="0.35" cy="0.3">
                    <stop offset="0" stop-color="#f6f5f0" /><stop offset="1" stop-color="#77746a" />
                </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="99" fill="url(#radio-compass-bezel)" />
            <circle cx="100" cy="100" r="92" fill="url(#radio-compass-face)" stroke="#11100f" stroke-width="3" />
            <path :d="rosePath" opacity="0.14" />
            <circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" />
            <path v-for="ticks in compassTicks" :key="ticks.width" :d="ticks.path" stroke="currentColor" :stroke-width="ticks.width" />
            <text v-for="mark in compassDegrees" :key="mark.label" class="radio-compass-degrees" :x="mark.x" :y="mark.y + 3.5" font-size="10" font-weight="600" text-anchor="middle" v-text="mark.label" />
            <text v-for="point in compassPoints" :key="point.label" :x="point.x" :y="point.y + point.size * 0.36" :font-size="point.size" font-weight="700" text-anchor="middle" v-text="point.label" />
            <g v-if="hasBearing" class="radio-needle" :style="{transform: `rotate(${heading}deg)`, transformOrigin: '100px 100px'}">
                <path d="M103 32L107 103H99Z" fill="#7a350055" />
                <path d="M100 29L103.5 100H96.5Z" fill="#b3200e" />
                <path d="M96.5 100H103.5L102 128H98Z" fill="#1a1206" />
                <circle cx="100" cy="132" r="5" fill="none" stroke="#1a1206" stroke-width="3" />
            </g>
            <circle cx="100" cy="100" r="9" fill="url(#radio-compass-hub)" stroke="#1a1206" />
            <path d="M95.5 102.5L104.5 97.5" stroke="#1a1206" stroke-width="1.6" />
            <path d="M22 78A81 81 0 0 1 122 22A110 110 0 0 0 22 78Z" fill="#fff" opacity="0.2" />
        </svg>
    </div>
</template>

<script>
import {formatBearingTitle, formatDistance, hasBearing} from '../../support/qso-map/contacts.mjs';
import {needleSwing, pointOnDial, shortestTurn} from '../../support/qso-map/dial.mjs';

const FULL_SCALE_MILES = 12500;
const SWEEP_DEGREES = 96;
// Just past either end of the scale.
const METER_PEGS = [-53, 53];
const METER_SWING_MS = 1700;
// The red end of the scale, as on a signal meter.
const LONG_HAUL_MILES = 8000;
// Most contacts are under 2,000 miles, so the low end of the scale is spread out.
const SPREAD_MILES = 500;
const MAJOR_MILES = [0, 500, 1000, 2000, 4000, 8000, 12000];
const MINOR_MILES = [250, 750, 1500, 3000, 6000, 10000];
const PIVOT = [100, 128];
const CENTER = [100, 100];

function angleFor(miles) {
    const share = Math.log1p(Math.min(miles, FULL_SCALE_MILES) / SPREAD_MILES)
        / Math.log1p(FULL_SCALE_MILES / SPREAD_MILES);
    return SWEEP_DEGREES * (share - 0.5);
}
function scaleArc(radius, from, to) {
    return `M${pointOnDial(PIVOT, radius, angleFor(from))}A${radius} ${radius} 0 0 1 ${pointOnDial(PIVOT, radius, angleFor(to))}`;
}
function line(center, from, to, angle) {
    return `M${pointOnDial(center, from, angle)}L${pointOnDial(center, to, angle)}`;
}

const DISTANCE_TICKS = [...MAJOR_MILES, ...MINOR_MILES].map(miles => {
    const major = MAJOR_MILES.includes(miles);
    const [x, y] = pointOnDial(PIVOT, 106, angleFor(miles));
    return {miles, major, x, y, path: line(PIVOT, major ? 88 : 92, 98, angleFor(miles))};
});
// Laid out like an antenna rotator's indicator: a tick every 5 degrees, numbered
// around the outside every 30, with the compass points inside.
function compassTicks(angles, length, width) {
    return {width, path: angles.map(angle => line(CENTER, 72 - length, 72, angle)).join('')};
}
function anglesEvery(step) {
    return Array.from({length: 360 / step}, (_, index) => index * step);
}
function compassMark(label, radius, angle) {
    const [x, y] = pointOnDial(CENTER, radius, angle);
    return {label: String(label), x, y};
}

const COMPASS_TICKS = [
    compassTicks(anglesEvery(5), 4, 0.8),
    compassTicks(anglesEvery(10), 7, 1.2),
    compassTicks(anglesEvery(30), 11, 2.4),
];
const COMPASS_DEGREES = anglesEvery(30).map(angle => compassMark(angle, 81, angle));
const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((label, index) => (
    {...compassMark(label, 50, index * 45), size: label.length === 1 ? 17 : 9}
));
// An eight-pointed star, long towards the four main points.
const ROSE_PATH = `M${anglesEvery(22.5).map((angle, index) => {
    const radius = index % 2 ? 11 : 26;
    return pointOnDial(CENTER, index % 4 ? radius : 39, angle);
}).join('L')}Z`;

// A needle meter for distance and a compass for bearing.
export default {
    name: 'RadioGauges',
    props: {
        contact: {type: Object, default: () => ({})},
    },
    data() {
        return {
            heading: Number(this.contact.bearing_degrees ?? 0),
            distanceTicks: DISTANCE_TICKS,
            compassTicks: COMPASS_TICKS,
            compassPoints: COMPASS_POINTS,
            compassDegrees: COMPASS_DEGREES,
            rosePath: ROSE_PATH,
            scalePath: scaleArc(88, 0, FULL_SCALE_MILES),
            longHaulPath: scaleArc(85, LONG_HAUL_MILES, FULL_SCALE_MILES),
        };
    },
    computed: {
        hasBearing() {
            return Boolean(hasBearing(this.contact));
        },
        distanceAngle() {
            return angleFor(Number(this.contact.distance ?? 0));
        },
        distanceLabel() {
            return formatDistance(this.contact.distance, null, this.contact.distance_estimated);
        },
        bearingLabel() {
            return formatBearingTitle(this.contact) || 'Bearing unknown';
        },
    },
    watch: {
        distanceAngle(angle) { this.swingMeter(angle); },
        // Accumulates, so the needle never swings the long way round past north.
        'contact.bearing_degrees'(degrees) {
            if (this.hasBearing) this.heading += shortestTurn(this.heading, Number(degrees));
        },
    },
    methods: {
        // Runs before the needle is redrawn, so it starts from wherever the last swing got to.
        swingMeter(angle) {
            const needle = this.$refs.meterNeedle;
            const matrix = new DOMMatrix(getComputedStyle(needle).transform);
            const from = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
            this.meterSwing?.cancel();
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            this.meterSwing = needle.animate(
                {transform: needleSwing(from, angle, METER_PEGS).map(degrees => `rotate(${degrees}deg)`)},
                METER_SWING_MS,
            );
        },
    },
};
</script>

<style>
/* The two gauges are laid out by the radio's face. */
.radio-gauges { display: contents; }
.radio-gauges svg { width: 100%; height: 100%; padding: 6px; color: #1a1206; fill: currentColor; background: linear-gradient(115deg, #fff5 0 22%, #fff0 22.5%), radial-gradient(ellipse at 50% 95%, #ffd98a, #ffb547 45%, #d9781c 100%); border: 5px solid #11100f; border-radius: 6px; box-shadow: inset 0 0 16px #7a3500aa, 0 0 0 1px #77746a, 0 0 18px #ff9a2e2e; animation: radio-lamps-warm 1.6s ease-out; }
/* Round, with its bezel and backlight drawn in the SVG. */
.radio-gauges .radio-compass { padding: 0; background: none; border: 0; border-radius: 50%; box-shadow: none; }
@media (max-width: 639px) { .radio-compass-degrees { display: none; } }
/* The compass needle overshoots and settles: the curve is a sampled damped cosine.
   Older browsers get the bezier. The meter's needle is animated by swingMeter(). */
.radio-needle { transition: transform 0.7s cubic-bezier(0.3, 1.5, 0.5, 1); }
@supports (transition-timing-function: linear(0, 1)) {
    .radio-needle { transition: transform 2.4s linear(0, 0.321, 0.726, 1.068, 1.269, 1.322, 1.262, 1.148, 1.031, 0.946, 0.907, 0.909, 0.936, 0.973, 1.004, 1.023, 1.029, 1.024, 1.014, 1.003, 0.996, 0.992, 0.992, 0.994, 0.997, 1, 1.002, 1.003, 1.002, 1.001, 1, 1, 0.999, 0.999, 0.999, 1, 1); }
}
@media (prefers-reduced-motion: reduce) { .radio-needle { transition: none; } .radio-gauges svg { animation: none; } }
</style>
