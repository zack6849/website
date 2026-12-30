<template>
    <div class="radio-readout">
        <div class="radio-readout-frequency">
            <div class="radio-lamps">
                <span class="radio-lamp radio-lamp-red" :class="{'is-lit': busy}">Busy</span>
                <span class="radio-lamp" :class="{'is-lit': contact.park_reference}">Park</span>
            </div>
            <NixieDisplay :value="frequency" class="radio-frequency" />
            <span class="radio-label normal-case">MHz</span>
        </div>
        <div class="radio-vfd">
            <div>
                <strong v-text="contact.to_callsign ?? 'No signal'" />
                <span v-text="[contact.band, contact.mode].filter(Boolean).join(' ')" />
            </div>
            <div v-text="contact.display_location ?? contact.to_country" />
            <div class="radio-vfd-log">
                <span v-text="date" />
                <span v-if="shared">{{ shared.position }}/{{ shared.count }} on {{ frequency }}</span>
            </div>
        </div>
        <div class="radio-dial-row">
            <button type="button" aria-label="Previous contact" :aria-disabled="index <= 0" @click="$emit('turn', -1)">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M14 3L4 10L14 17Z" fill="currentColor" /></svg>
            </button>
            <RadioDial
                :bands="dialBands"
                :band="contact.band"
                :khz="khz"
                :index="index"
                :count="count"
                :value-text="tuningText"
                @turn="(...turn) => $emit('turn', ...turn)"
                @tune="$emit('tune', $event)"
            />
            <button type="button" aria-label="Next contact" :aria-disabled="index >= count - 1" @click="$emit('turn', 1)">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3L16 10L6 17Z" fill="currentColor" /></svg>
            </button>
        </div>
    </div>
</template>

<script>
import {formatMegahertz} from '../../support/qso-radio/tuning.mjs';
import NixieDisplay from './NixieDisplay.vue';
import RadioDial from './RadioDial.vue';

// The station display: frequency tubes, the contact's details, and the dial
// with a button at each end for the previous and next contact.
export default {
    name: 'RadioReadout',
    components: {NixieDisplay, RadioDial},
    props: {
        // The tuned contact's properties; empty when there is none.
        contact: {type: Object, required: true},
        khz: {type: Number, default: null},
        // {position, count} among contacts on this frequency, or null if it is alone.
        shared: {type: Object, default: null},
        dialBands: {type: Array, required: true},
        busy: {type: Boolean, default: false},
        // The tuned contact's place in the tuning order, or -1.
        index: {type: Number, default: -1},
        count: {type: Number, default: 0},
        tuningText: {type: String, default: ''},
    },
    // turn: contacts to move by, or with a second argument of true, frequencies. tune: the index of the station picked on the dial.
    emits: ['turn', 'tune'],
    computed: {
        frequency() {
            return formatMegahertz(this.khz);
        },
        date() {
            return this.contact.qso_date ? `${this.contact.qso_date.slice(0, 16)} UTC` : '';
        },
    },
};
</script>

<style>
.radio-readout {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 10px 26px;
    padding: 12px 16px;
    background: #0d0c0b;
    border-radius: 4px;
    box-shadow: 0 0 0 3px #2a2925, 0 0 0 4px #7d7a6f, inset 0 2px 10px #000;
}

.radio-readout-frequency {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
}

.radio-dial-row {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr) 48px;
    gap: 10px;
}

.radio-dial-row button {
    color: #ff5a3c;
    background: #3d3b35;
    border-radius: 4px;
    box-shadow: 0 0 0 1px #000;
    cursor: pointer;
    touch-action: manipulation;
}

.radio-dial-row button svg {
    width: 18px;
    margin: auto;
}

.radio-dial-row button:active {
    background: #2c2b27;
    box-shadow: 0 0 0 1px #000, inset 0 2px 5px #000a;
}

.radio-dial-row button[aria-disabled="true"] {
    color: #8a867a;
    cursor: default;
}

.radio-frequency {
    font-size: 54px;
}

.radio-lamps {
    display: grid;
    gap: 10px;
}

.radio-lamp {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #a5a297;
}

.radio-lamp::before {
    content: "";
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #16381c;
    box-shadow: inset 0 1px 2px #000, 0 0 0 1px #55534a;
    transition: background 0.35s, box-shadow 0.35s;
}

.radio-lamp-red::before {
    background: #47120c;
}

.radio-lamp.is-lit {
    color: #fff;
}

.radio-lamp.is-lit::before {
    background: #7dff8a;
    box-shadow: 0 0 9px #3dff55, 0 0 0 1px #55534a;
}

.radio-lamp-red.is-lit::before {
    background: #ff6a55;
    box-shadow: 0 0 9px #ff3019, 0 0 0 1px #55534a;
}

.radio-vfd {
    min-width: 0;
    font: 14px/1.45 ui-monospace, "DejaVu Sans Mono", monospace;
    color: #7fe9dc;
    text-shadow: 0 0 7px #2fd6c488;
}

.radio-vfd > div {
    min-height: 1.45em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.radio-vfd > div:has(span) {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
}

/* Room for the count to wrap, so that tuning never moves the layout. */
.radio-vfd > .radio-vfd-log {
    flex-wrap: wrap;
    align-content: start;
    gap: 0 8px;
    min-height: 2.9em;
}

.radio-vfd strong {
    font-size: 19px;
    line-height: 1.3;
    color: #b9fff5;
}

@media (max-width: 1023px) {
    .radio-frequency {
        font-size: clamp(30px, 6.3vw, 54px);
    }
}

@media (max-width: 639px) {
    .radio-readout {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        padding: 10px;
    }

    .radio-readout-frequency {
        gap: 9px;
    }

    .radio-frequency {
        font-size: clamp(30px, 9vw, 54px);
    }

    .radio-dial-row {
        grid-template-columns: 44px minmax(0, 1fr) 44px;
        gap: 6px;
    }

    .radio-vfd {
        font-size: 11.5px;
    }

    .radio-vfd > .radio-vfd-log {
        min-height: 1.45em;
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-lamp::before {
        transition: none;
    }
}
</style>
