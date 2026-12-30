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
        <div class="radio-lcd">
            <div class="radio-lcd-station">
                <RadioSegmentText class="radio-lcd-callsign" :text="contact.to_callsign ?? 'No signal'" />
                <RadioSegmentText :text="signal" :cells="8" />
            </div>
            <RadioSegmentText :text="place" />
            <RadioSegmentText :text="date" />
        </div>
        <div class="radio-count">
            <span class="radio-label">On freq</span>
            <div class="radio-lcd"><RadioSegmentText :text="position" :cells="7" /></div>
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
import {segmentText} from '../../support/qso-radio/segments.mjs';
import {formatMegahertz} from '../../support/qso-radio/tuning.mjs';
import NixieDisplay from './NixieDisplay.vue';
import RadioDial from './RadioDial.vue';
import RadioSegmentText from './RadioSegmentText.vue';

// The station display: frequency tubes, the contact's details, and the dial
// with a button at each end for the previous and next contact.
export default {
    name: 'RadioReadout',
    components: {NixieDisplay, RadioDial, RadioSegmentText},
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
        // Places written in another alphabet cannot be shown, so those give the country.
        place() {
            return segmentText(this.contact.display_location) || this.contact.to_country || '';
        },
        signal() {
            return [this.contact.band, this.contact.mode].filter(Boolean).join(' ');
        },
        // Where the contact comes among those on the same frequency.
        position() {
            if (this.shared) return `${this.shared.position}/${this.shared.count}`;
            return this.index < 0 ? '' : '1/1';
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
    grid-template-columns: auto minmax(0, 1fr) 76px;
    align-items: center;
    gap: 10px;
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
    margin-right: 16px;
}

.radio-dial-row {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr) 76px;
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

.radio-lcd {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: space-evenly;
    align-self: stretch;
    gap: 8px;
    min-width: 0;
    padding: 14px 16px;
    font-size: 13px;
    color: #7fe9dc;
    /* Light bleeding from the segments, close in and then further out. */
    text-shadow: 0 0 2px #7fe9dc99, 0 0 9px #2fd6c4b3;
    /* The backlight is a little weaker towards the edges. */
    background: radial-gradient(ellipse at 45% 50%, #0a2d2b, #051a19 95%);
    overflow: hidden;
    border-radius: 3px;
    box-shadow: 0 0 0 1px #000, inset 0 2px 8px #000a;
}

.radio-lcd-station {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 5px;
}

.radio-lcd-callsign {
    font-size: 19px;
}

/* Right above the button for the next contact. */
.radio-count {
    display: grid;
    align-self: end;
    justify-items: center;
    gap: 7px;
}

.radio-count .radio-lcd {
    padding: 9px 6px;
    font-size: 11px;
}

@media (min-width: 1280px) {
    .radio-readout > .radio-lcd {
        gap: 9px;
        font-size: 15px;
    }

    .radio-lcd-callsign {
        font-size: 24px;
    }
}

/* Beside the scoreboard there is less room, and the callsign has to fit. */
@media (min-width: 1280px) and (max-width: 1499px) {
    .radio-readout .radio-frequency {
        font-size: 40px;
    }

    .radio-readout-frequency {
        gap: 10px;
        margin-right: 6px;
    }

    .radio-readout > .radio-lcd {
        font-size: 13px;
    }

    .radio-lcd-callsign {
        font-size: 17px;
    }
}

@media (max-width: 1023px) {
    .radio-readout {
        grid-template-columns: minmax(0, 1fr) 76px;
    }

    .radio-readout-frequency {
        grid-column: 1 / -1;
    }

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
        margin-right: 0;
    }

    .radio-frequency {
        font-size: clamp(30px, 9vw, 54px);
    }

    .radio-dial-row {
        grid-template-columns: 44px minmax(0, 1fr) 44px;
        gap: 6px;
    }

    .radio-readout > .radio-lcd {
        padding: 14px 12px;
        font-size: 12px;
    }

    .radio-lcd-callsign {
        font-size: clamp(15px, 4.2vw, 21px);
    }

    .radio-count {
        display: flex;
        align-items: center;
        justify-content: end;
        gap: 10px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-lamp::before {
        transition: none;
    }
}
</style>
