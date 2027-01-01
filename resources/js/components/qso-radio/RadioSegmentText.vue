<template>
    <div class="segments" :class="{'has-colon': shown.includes(':'), 'is-fixed': cells}" :style="{'--cells': cells || null}" :data-unlit="unlit"><span v-text="shown" /></div>
</template>

<script>
import {segmentText, unlitSegments} from '../../support/qso-radio/segments.mjs';

// One line of a segment display, with its unlit segments showing faintly.
export default {
    name: 'RadioSegmentText',
    props: {
        text: {type: String, default: ''},
        // For a display this many characters wide, filled from the right. Otherwise it takes the room there is.
        cells: {type: Number, default: 0},
    },
    computed: {
        shown() {
            return segmentText(this.text).padStart(this.cells);
        },
        unlit() {
            return unlitSegments(this.shown);
        },
    },
};
</script>

<style>
/* DSEG by keshikan, under the SIL Open Font License beside it. */
@font-face {
    font-family: "DSEG14";
    src: url('../../../fonts/dseg/DSEG14Classic-Regular.woff2') format('woff2');
    font-display: block;
}

.segments {
    --cell: 0.816em;
    --colon: 0px;
    position: relative;
    /* Whole characters only. */
    width: calc(round(down, 100% - var(--colon), var(--cell)) + var(--colon));
    /* Cuts off what does not fit, but not the glow around the text. */
    clip-path: inset(-12px 0 -12px -12px);
    font-family: "DSEG14", ui-monospace, monospace;
    line-height: 1.12;
    /* Empty lines keep their place. */
    min-height: 1.12em;
    white-space: pre;
    /* The font's space is narrower than its characters. */
    word-spacing: 0.616em;
}

.segments.has-colon {
    --colon: 0.2em;
}

.segments.is-fixed {
    width: calc(var(--cells) * var(--cell));
}

.segments::before {
    content: attr(data-unlit) / "";
    position: absolute;
    inset: 0 auto auto 0;
    color: #7fe9dc08;
    text-shadow: none;
}

.segments > span {
    position: relative;
}
</style>
