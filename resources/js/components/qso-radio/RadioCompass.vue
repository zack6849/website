<template>
    <svg class="radio-gauge radio-compass" viewBox="0 0 200 200" role="img" :aria-label="label">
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
        <path v-for="ticks in ticks" :key="ticks.width" :d="ticks.path" stroke="currentColor" :stroke-width="ticks.width" />
        <text v-for="mark in degreeMarks" :key="mark.label" class="radio-compass-degrees" :x="mark.x" :y="mark.y + 3.5" font-size="10" font-weight="600" text-anchor="middle" v-text="mark.label" />
        <text v-for="point in points" :key="point.label" :x="point.x" :y="point.y + point.size * 0.36" :font-size="point.size" font-weight="700" text-anchor="middle" v-text="point.label" />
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
</template>

<script>
import {formatBearingTitle, hasBearing} from '../../support/qso-map/contacts.mjs';
import {pointOnDial, shortestTurn, tickPath} from '../../support/qso-radio/angles.mjs';

const CENTER = [100, 100];
const SCALE_RADIUS = 72;

function anglesEvery(step) {
    return Array.from({length: 360 / step}, (_, index) => index * step);
}
function ticksEvery(step, length, width) {
    const path = anglesEvery(step)
        .map(angle => tickPath(CENTER, SCALE_RADIUS - length, SCALE_RADIUS, angle))
        .join('');
    return {width, path};
}
function markAt(label, radius, angle) {
    const [x, y] = pointOnDial(CENTER, radius, angle);
    return {label: String(label), x, y};
}

// Laid out like an antenna rotator's indicator: a tick every 5 degrees, numbered
// around the outside every 30, with the compass points inside.
const TICKS = [ticksEvery(5, 4, 0.8), ticksEvery(10, 7, 1.2), ticksEvery(30, 11, 2.4)];
const DEGREE_MARKS = anglesEvery(30).map(angle => markAt(angle, 81, angle));
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((label, index) => (
    {...markAt(label, 50, index * 45), size: label.length === 1 ? 17 : 9}
));
// A star with long arms to the four main points, shorter ones between, and notches.
const ROSE_RADII = [39, 11, 26, 11];
const ROSE_PATH = `M${anglesEvery(22.5)
    .map((angle, index) => pointOnDial(CENTER, ROSE_RADII[index % ROSE_RADII.length], angle))
    .join('L')}Z`;

// Shows the direction of a contact from the home station.
export default {
    name: 'RadioCompass',
    props: {
        contact: {type: Object, default: () => ({})},
    },
    data() {
        return {
            heading: Number(this.contact.bearing_degrees ?? 0),
            ticks: TICKS,
            degreeMarks: DEGREE_MARKS,
            points: POINTS,
            rosePath: ROSE_PATH,
        };
    },
    computed: {
        hasBearing() {
            return hasBearing(this.contact);
        },
        label() {
            return formatBearingTitle(this.contact) || 'Bearing unknown';
        },
    },
    watch: {
        // Accumulates, so the needle never swings the long way round past north.
        'contact.bearing_degrees'(degrees) {
            if (this.hasBearing) this.heading += shortestTurn(this.heading, degrees);
        },
    },
};
</script>

<style>
/* Round, with its bezel and backlight drawn in the SVG. */
.radio-compass {
    border-radius: 50%;
}

@media (max-width: 639px) {
    .radio-compass-degrees {
        display: none;
    }
}

/* The compass needle overshoots and settles: the curve is a sampled damped cosine.
   Older browsers get the bezier. */
.radio-needle {
    transition: transform 0.7s cubic-bezier(0.3, 1.5, 0.5, 1);
}

@supports (transition-timing-function: linear(0, 1)) {
    .radio-needle {
        transition: transform 2.4s linear(0, 0.321, 0.726, 1.068, 1.269, 1.322, 1.262, 1.148, 1.031, 0.946, 0.907, 0.909, 0.936, 0.973, 1.004, 1.023, 1.029, 1.024, 1.014, 1.003, 0.996, 0.992, 0.992, 0.994, 0.997, 1, 1.002, 1.003, 1.002, 1.001, 1, 1, 0.999, 0.999, 0.999, 1, 1);
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-needle {
        transition: none;
    }
}
</style>
