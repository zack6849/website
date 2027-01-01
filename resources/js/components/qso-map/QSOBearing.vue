<template>
    <span
        v-if="hasBearing(contact)"
        class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs text-gray-700"
        :title="formatBearingTitle(contact)"
    >
        <span
            class="direction-arrow"
            :style="directionArrowStyle(contact.bearing_degrees)"
            aria-hidden="true"
        >↑</span>
        <span class="sr-only" v-text="formatBearingTitle(contact)" />
    </span>
</template>

<script>
import {directionArrowStyle, formatBearingTitle, hasBearing} from '../../support/qso-map/contacts.mjs';

// A compass arrow pointing from the home station towards a contact, north up.
export default {
    name: 'QSOBearing',
    props: {
        // Needs bearing_degrees and bearing_cardinal; renders nothing without them.
        contact: {type: Object, required: true},
    },
    methods: {
        directionArrowStyle,
        formatBearingTitle,
        hasBearing,
    },
};
</script>

<style>
.direction-arrow {
    display: inline-block;
    line-height: 1;
    transform-origin: center;
}
</style>
