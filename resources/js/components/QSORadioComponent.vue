<template>
    <div class="isolate space-y-5">
        <div class="-mt-5">
            <p class="text-lg leading-snug text-gray-900 sm:text-xl">
                One of my hobbies is <a target="_blank" rel="noopener noreferrer" href="https://en.wikipedia.org/wiki/Amateur_radio" class="text-brand-700 underline hover:text-brand-900">Ham Radio</a>.
            </p>
            <p class="mt-1 max-w-prose text-base text-gray-600">
                This logbook shows stations and parks I have contacted, with a map view for each contact.
            </p>
            <p v-if="lastImportSummary" class="mt-2 text-xs text-gray-500" v-text="lastImportSummary" />
        </div>

        <div>
            <RadioCounterBox :breakdown="breakdown" />
            <section id="qso-map-shell" class="radio-case radio" aria-label="Radio">
                <div class="radio-face">
                    <div class="radio-scope">
                        <div id="map" ref="mapContainer" />
                        <p v-if="mapStatus === 'loading'" role="status">Please wait, map loading...</p>
                        <p v-else-if="mapStatus === 'failed'" role="alert">The map could not be loaded.</p>
                    </div>

                    <RadioTuningKnob
                        :model-value="tunedIndex"
                        :count="stations.length"
                        :value-text="tuningText"
                        @turn="turn"
                    />

                    <div class="radio-counter">
                        <div class="radio-readout">
                            <div class="radio-lamps">
                                <span class="radio-lamp radio-lamp-red" :class="{'is-lit': loadingContacts}">Busy</span>
                                <span class="radio-lamp" :class="{'is-lit': tuned.park_reference}">Park</span>
                            </div>
                            <NixieDisplay :value="frequency" class="radio-frequency" />
                            <span class="radio-label normal-case">MHz</span>
                        </div>
                        <div class="radio-vfd">
                            <div>
                                <strong v-text="tuned.to_callsign ?? 'No signal'" />
                                <span v-text="[tuned.band, tuned.mode].filter(Boolean).join(' ')" />
                            </div>
                            <div v-text="tuned.display_location ?? tuned.to_country" />
                            <div class="radio-vfd-log">
                                <span v-text="tunedDate" />
                                <span v-if="shared">{{ shared.position }}/{{ shared.count }} on {{ frequency }}</span>
                            </div>
                        </div>
                        <div class="radio-dial-row">
                            <button type="button" aria-label="Previous contact" :aria-disabled="tunedIndex <= 0" @click="turn(-1)"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M14 3L4 10L14 17Z" fill="currentColor" /></svg></button>
                            <RadioDial :bands="dialBands" :band="tuned.band" :khz="tunedKhz" @tune="tuneTo" />
                            <button type="button" aria-label="Next contact" :aria-disabled="tunedIndex >= stations.length - 1" @click="turn(1)"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3L16 10L6 17Z" fill="currentColor" /></svg></button>
                        </div>
                    </div>

                    <RadioGauges :contact="tuned" />
                    <div class="radio-switches">
                        <RadioRotarySwitch v-model="band" label="Band" :options="bandOptions" />
                        <RadioRotarySwitch v-model="mode" label="Mode" :options="modeOptions" />
                    </div>
                </div>
            </section>
        </div>

        <QSOContactTable
            class="radio-log"
            show-comments
            :contacts="contacts.features"
            :selected-id="tunedContactId"
            :loading="loadingContacts"
            :failed="contactsFailed"
            :total="resultMeta.total"
            :limit="resultMeta.limit"
            :sort-label="sortLabel"
            @select="selectFromTable"
            @highlight="highlightContact"
            @clear-highlight="highlightContact(null)"
            @retry="loadContacts"
        >
            <template #controls>
                <div class="log-controls">
                    <label>
                        Search logbook
                        <input v-model.trim="search" type="search" placeholder="Callsign, grid, country, comments" />
                    </label>
                    <div role="group" aria-labelledby="log-sort-label">
                        <div id="log-sort-label">Sort</div>
                        <div class="log-sorts">
                            <button
                                v-for="option in sortOptions"
                                :key="option.value"
                                type="button"
                                :aria-pressed="option.value === sort"
                                @click="sort = option.value"
                                v-text="option.label"
                            />
                        </div>
                    </div>
                </div>
            </template>
        </QSOContactTable>
    </div>
</template>

<script>
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import {contactId} from '../support/qso-map/contacts.mjs';
import {RADIO_THEME} from '../support/qso-map/themes.mjs';
import {ALL, byWavelength, SORT_OPTIONS} from '../support/qso-map/filters.mjs';
import {dialBands, kilohertz, sharedFrequency, tuningOrder, turnTo} from '../support/qso-map/tuning.mjs';
import QSOMapComponent from './QSOMapComponent.vue';
import NixieDisplay from './qso-radio/NixieDisplay.vue';
import RadioRotarySwitch from './qso-radio/RadioRotarySwitch.vue';
import RadioCounterBox from './qso-radio/RadioCounterBox.vue';
import RadioDial from './qso-radio/RadioDial.vue';
import RadioGauges from './qso-radio/RadioGauges.vue';
import RadioTuningKnob from './qso-radio/RadioTuningKnob.vue';

// Turning the knob updates the dials at once; the globe follows when it rests.
// Phones pin the popup across the top of the globe; see the styles below.
const PINNED_POPUP = {media: '(max-width: 639px)', height: 145};
const TUNING_SETTLE_MS = 400;

function filterField(name) {
    return {
        get() { return this.filters[name]; },
        set(value) { this.filters = {...this.filters, [name]: value}; },
    };
}

// Mockup of the radio page as a radio (/radio/mockup). All behavior comes from
// QSOMapComponent; this only replaces its look and adds tuning.
export default {
    name: 'QSORadioComponent',
    extends: QSOMapComponent,
    components: {NixieDisplay, RadioCounterBox, RadioDial, RadioRotarySwitch, RadioGauges, RadioTuningKnob},
    props: {
        // From LogbookStatsService::breakdown()
        breakdown: {type: Array, required: true},
    },
    data() {
        return {tunedContactId: this.initialContactId, sortOptions: SORT_OPTIONS};
    },
    computed: {
        band: filterField('band'),
        mode: filterField('mode'),
        search: filterField('search'),
        sort: filterField('sort'),
        // From the longest wavelength, as on a real band switch.
        bandOptions() {
            return [ALL, ...byWavelength(this.bands)];
        },
        modeOptions() {
            return [ALL, ...this.modes];
        },
        tunedContact() {
            return this.contacts.features.find(contact => contactId(contact) === this.tunedContactId);
        },
        tuned() {
            return this.tunedContact?.properties ?? {};
        },
        tunedDate() {
            return this.tuned.qso_date ? `${this.tuned.qso_date.slice(0, 16)} UTC` : '';
        },
        tunedKhz() {
            return this.tunedContact ? kilohertz(this.tunedContact) : null;
        },
        // Unlit tubes when the log has no frequency.
        frequency() {
            return this.tunedKhz === null ? '  .   ' : (this.tunedKhz / 1000).toFixed(3);
        },
        // The knob's order, whatever the logbook's.
        stations() {
            return tuningOrder(this.contacts.features);
        },
        tunedIndex() {
            return this.stations.indexOf(this.tunedContact);
        },
        // The chosen band's scale, or every band when the switch is on All.
        dialBands() {
            if (this.band !== ALL) return dialBands(this.stations, [this.band]);
            const used = this.stations.map(({properties}) => properties.band);
            return dialBands(this.stations, byWavelength(new Set([...this.bands, ...used])));
        },
        shared() {
            return sharedFrequency(this.stations, this.tunedIndex);
        },
        tuningText() {
            return [
                `${this.frequency} MHz`, this.tuned.to_callsign,
                this.tuned.display_location ?? this.tuned.to_country,
                this.shared && `${this.shared.position} of ${this.shared.count} on this frequency`,
            ].filter(Boolean).join(', ');
        },
    },
    created() {
        this.mapTheme = RADIO_THEME;
        this.settleTimeout = null;
        // Whether the visitor chose the contact, rather than it being first in the list.
        this.hasTuned = this.initialContactId !== null;
        // The first results leave the globe on its opening view.
        this.hasResults = false;
    },
    beforeUnmount() {
        clearTimeout(this.settleTimeout);
    },
    methods: {
        turn(steps, coarse) {
            this.tuneTo(turnTo(this.stations, this.tunedIndex, steps, coarse));
        },
        tuneTo(index) {
            const contact = this.stations[index];
            if (!contact) return;
            this.hasTuned = true;
            this.tunedContactId = contactId(contact);
            clearTimeout(this.settleTimeout);
            this.settleTimeout = setTimeout(() => this.selectContact(contact), TUNING_SETTLE_MS);
        },
        showContacts(data) {
            clearTimeout(this.settleTimeout);
            QSOMapComponent.methods.showContacts.call(this, data);
            // Stay on the chosen contact if it is still listed; otherwise take the first.
            const contacts = this.contacts.features;
            const kept = this.hasTuned
                && contacts.find(contact => contactId(contact) === this.tunedContactId);
            const contact = kept || contacts[0];
            this.tunedContactId = contact ? contactId(contact) : null;
            if (contact && this.hasResults && this.selectedContactId !== this.tunedContactId) {
                this.showOnMap(contact);
            }
            this.hasResults ||= Boolean(contact);
        },
        selectContact(contact, options = {}) {
            clearTimeout(this.settleTimeout);
            this.hasTuned = true;
            this.tunedContactId = contactId(contact);
            this.showOnMap(contact, options);
        },
        showOnMap(contact, options = {}) {
            QSOMapComponent.methods.selectContact.call(this, contact, {
                ...options, animate: true, framePath: true,
                coveredTop: window.matchMedia(PINNED_POPUP.media).matches ? PINNED_POPUP.height : 0,
            });
        },
        selectFromMap(contact, clickedLngLat) {
            this.selectContact(contact, {popupLngLat: clickedLngLat});
        },
    },
};
</script>

<style>
/* Case: brushed aluminium. */
.radio-case { position: relative; padding: 11px; border-radius: 12px; background: repeating-linear-gradient(90deg, #fff1 0 1px, #0000 1px 3px), linear-gradient(#e4e2da, #b3b0a6 12%, #a19e94 85%, #6f6c64); box-shadow: inset 0 1px 0 #fff, inset 0 -2px 2px #0006, 0 18px 30px -14px #000a; }
/* Charcoal wrinkle paint. */
.radio-face { position: relative; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 18px; padding: 26px; color: #e8e6dc; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .35 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"), linear-gradient(#55534a, #46443d 30%, #3a3933); box-shadow: inset 0 0 0 1px #1b1a17, inset 0 2px 8px #000a; }
/* Firefox on Android can leave hairline gaps inside large rounded boxes, which
   let the white page through. This plain square panel behind them keeps any gap dark. */
.radio-case::before { content: ""; position: absolute; inset: 6px; z-index: -1; background: #45433c; }
/* A screw in each corner. */
.radio-face::after { content: ""; position: absolute; inset: 7px; pointer-events: none; --screw: radial-gradient(circle at 40% 35%, #e9e7df, #8d8a80 5px, #1b1a17 6px, #0000 6.5px); background: var(--screw) 0 0, var(--screw) 100% 0, var(--screw) 0 100%, var(--screw) 100% 100%; background-size: 14px 14px; background-repeat: no-repeat; }
.radio :focus-visible { outline: 2px solid #ffb057; outline-offset: 3px; }
.radio-label { font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e8e6dc; }
.radio-label.normal-case { text-transform: none; }

.radio-counter { grid-column: 1 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px 26px; padding: 12px 16px; background: #0d0c0b; border-radius: 4px; box-shadow: 0 0 0 3px #2a2925, 0 0 0 4px #7d7a6f, inset 0 2px 10px #000; }
.radio-readout { display: flex; align-items: center; justify-content: center; gap: 16px; }
.radio-dial-row { grid-column: 1 / -1; display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; gap: 10px; }
.radio-dial-row > .radio-dial { grid-column: 2; }
.radio-dial-row button { color: #ff5a3c; background: linear-gradient(#4b4942, #2c2b27); border-radius: 4px; box-shadow: 0 0 0 1px #000, inset 0 1px 0 #fff4; cursor: pointer; touch-action: manipulation; }
.radio-dial-row button svg { width: 18px; margin: auto; }
.radio-dial-row button:last-child { grid-column: 3; }
.radio-dial-row button:active { background: #2c2b27; box-shadow: 0 0 0 1px #000, inset 0 2px 5px #000a; }
.radio-dial-row button[aria-disabled="true"] { color: #8a867a; cursor: default; }
.radio-frequency { font-size: 54px; }
.radio-lamps { display: grid; gap: 10px; }
.radio-lamp { display: flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #a5a297; }
.radio-lamp::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: #16381c; box-shadow: inset 0 1px 2px #000, 0 0 0 1px #55534a; transition: background 0.35s, box-shadow 0.35s; }
/* Backlights coming up to temperature when the radio is switched on. */
@keyframes radio-lamps-warm { 0% { filter: brightness(0.25); } 12% { filter: brightness(0.6); } 20% { filter: brightness(0.4); } 100% { filter: none; } }
.radio-lamp-red::before { background: #47120c; }
.radio-lamp.is-lit { color: #fff; }
.radio-lamp.is-lit::before { background: #7dff8a; box-shadow: 0 0 9px #3dff55, 0 0 0 1px #55534a; }
.radio-lamp-red.is-lit::before { background: #ff6a55; box-shadow: 0 0 9px #ff3019, 0 0 0 1px #55534a; }
.radio-vfd { min-width: 0; font: 14px/1.45 ui-monospace, "DejaVu Sans Mono", monospace; color: #7fe9dc; text-shadow: 0 0 7px #2fd6c488; }
.radio-vfd > div { min-height: 1.45em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.radio-vfd > div:has(span) { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
/* Room for the count to wrap, so that tuning never moves the layout. */
.radio-vfd > .radio-vfd-log { flex-wrap: wrap; align-content: start; gap: 0 8px; min-height: 2.9em; }
.radio-vfd strong { font-size: 19px; line-height: 1.3; color: #b9fff5; }

.radio-scope { grid-column: span 9; display: flex; flex-direction: column; padding: 12px 12px 8px; background: #11100f; border-radius: 10px; box-shadow: inset 0 3px 10px #000, 0 1px 0 #ffffff2e, 0 0 0 1px #24231f; }
.radio-scope p { margin: 8px 4px 0; font-size: 13px; color: #b9b6ab; }
.radio #map { flex: 1; height: auto; min-height: 480px; border-radius: 14px; overflow: hidden; background-color: #0a0908; background-image: radial-gradient(circle at 17px 23px, #e6d9b4aa 0.8px, #0000 1.5px), radial-gradient(circle at 67px 83px, #7fe9dc66 1px, #0000 1.7px), radial-gradient(circle at 113px 47px, #e6d9b466 0.6px, #0000 1.2px); }
.radio .maplibregl-ctrl-attrib { color: #b9b094; background: #15140fd9; }
.radio .maplibregl-ctrl-attrib a { color: inherit; }
.radio .maplibregl-ctrl-attrib-button { filter: invert(0.8); }

.radio-tuning { grid-column: span 3; }
.radio-gauges svg:first-child { grid-column: span 3; }
.radio-gauges svg:last-child { grid-column: span 2; }
.radio-switches { grid-column: span 7; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; gap: 8px; }

/* The details have to fit inside the globe's window, whatever its size. */
.radio .maplibregl-popup .maplibregl-popup-content { max-height: 250px; overflow-y: auto; padding: 10px 12px; font-size: 12px; line-height: 1.4; color: #e6d9b4; background: #0f0e0c; border: 1px solid #5d8f85; border-radius: 6px; box-shadow: 0 4px 14px #000a; }
.radio .maplibregl-popup-content b { color: #7fe9dc; }
.radio .maplibregl-popup[class*="anchor-top"] .maplibregl-popup-tip { border-bottom-color: #5d8f85; }
.radio .maplibregl-popup[class*="anchor-bottom"] .maplibregl-popup-tip { border-top-color: #5d8f85; }
.radio .maplibregl-popup-anchor-left .maplibregl-popup-tip { border-right-color: #5d8f85; }
.radio .maplibregl-popup-anchor-right .maplibregl-popup-tip { border-left-color: #5d8f85; }
.radio .maplibregl-popup .maplibregl-popup-close-button { color: #b9b094; }
.radio .maplibregl-popup .maplibregl-popup-close-button:hover { color: #fff3d6; background: #35332b; }

/* Shared by every knob: fluted black skirt, spun-aluminium face. The light stays put as they turn. */
.radio-knob { display: block; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(#1d1c1a 0 60%, #0000 61%), repeating-conic-gradient(#0f0e0d 0 5deg, #45433d 7deg, #0f0e0d 10deg); box-shadow: 0 6px 10px #000a, 0 1px 0 #ffffff30; }
.radio-knob > span { position: absolute; border-radius: 50%; }
.radio-knob-turn { inset: 0; transition: transform 0.2s; }
.radio-knob-face { background: repeating-radial-gradient(circle, #0000 0 1px, #0000000f 1px 2px), conic-gradient(from 20deg, #f6f5f0, #a19e94 12%, #dddbd2 24%, #8f8c82 38%, #f1efe9 50%, #a19e94 62%, #dddbd2 74%, #8f8c82 88%, #f6f5f0); box-shadow: 0 0 0 1px #0b0a09, inset 0 0 3px #0008; }

/* The contacts table as a paper logbook: printed form, handwritten entries. */
.radio-log { --ink: #1d2f6f; --rule: #a9c4bd; --print: #3d5c50; position: relative; color: var(--ink); background: #f8f1dc; border: 0; border-radius: 3px; box-shadow: 0 0 0 1px #cfc3a0, 3px 3px 0 #efe6cb, 3px 3px 0 1px #cfc3a0, 6px 6px 0 #e8dec0, 6px 6px 0 1px #c5b993, 0 18px 26px -12px #0007; }
.radio-log > div { border-color: var(--print); }
.radio-log h2 { font-size: 14px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--print); }
.radio-log table { border-collapse: collapse; }
/* A line to write the search on, and the chosen order circled in pen. */
.log-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px 36px; padding: 12px 12px 14px; border-bottom: 1px solid var(--print); font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--print); }
.log-controls input { display: block; width: 100%; height: 40px; padding: 4px 2px 0; font: 19px Kalam, cursive; letter-spacing: 0; color: var(--ink); background: none; border: 0; border-bottom: 1.5px solid var(--print); border-radius: 0; }
.log-controls input::placeholder { color: #75694a; opacity: 1; }
.log-controls input:focus { outline: 0; border-bottom-color: var(--ink); box-shadow: 0 1.5px 0 var(--ink); }
.log-sorts { display: flex; flex-wrap: wrap; gap: 0 4px; margin-left: -12px; }
.log-sorts button { min-height: 40px; padding: 4px 13px 0; font: 17px Kalam, cursive; letter-spacing: 0; color: var(--ink); border: 2px solid #0000; border-radius: 55% 45% 50% 50% / 60% 50% 55% 45%; cursor: pointer; }
.log-sorts button:hover { background: #fff8; }
.log-sorts button[aria-pressed="true"] { border-color: #b3341f; }
.log-sorts button:focus-visible { outline: 2px solid var(--ink); outline-offset: 1px; }
/* Above the stamps, which would otherwise scroll over it. */
.radio-log thead { z-index: 1; background: #ece5c9; box-shadow: inset 0 -2px 0 var(--print); }
.radio-log th { font-size: 11px; letter-spacing: 0.08em; color: var(--print); }
.radio-log th + th, .radio-log td + td { border-left: 1px solid var(--rule); }
.radio-log th:nth-child(2), .radio-log td:nth-child(2) { border-left: 3px double #d0705f; }
.radio-log tbody, .radio-log tbody tr { background: none; }
.radio-log tbody tr { border: 0; border-bottom: 1px solid var(--rule); }
.radio-log tbody tr:hover { background: #fff8; }
.radio-log tbody tr:has([aria-pressed="true"]) { background: linear-gradient(100deg, #ffe95c00, #ffe95cc0 1.5% 98%, #ffe95c00); }
.radio-log td { padding-block: 7px; font-family: Kalam, cursive; font-size: 17px; line-height: 1.3; color: var(--ink); }
.radio-log .qso-comments { min-width: 130px; font-size: 15px; overflow-wrap: anywhere; }
.radio-log td div, .radio-log td .text-gray-500 { color: inherit; }
.radio-log td .text-xs { font-size: 14px; }
.radio-log td button { font-size: 19px; font-weight: 700; color: inherit; }
/* Parks get a rubber stamp. */
.radio-log td .bg-emerald-100 { padding: 0 6px; font: 700 11px/1.5 var(--font-sans, sans-serif); letter-spacing: 0.1em; color: #a5321f; background: none; border: 2px solid; border-radius: 3px; transform: rotate(-4deg); }
.radio-log td [title^="Bearing"] { color: inherit; background: none; border: 1.5px solid; }

/* Tablets and unfolded phones. */
@media (max-width: 1023px) {
    .radio { padding: 6px; }
    .radio-face { gap: 12px; padding: 22px 14px; }
    .radio-frequency { font-size: clamp(30px, 6.3vw, 54px); }
    .radio-scope { padding: 8px; }
    .radio #map { min-height: 340px; }
    .radio-gauges svg:first-child { grid-column: span 4; }
    .radio-gauges svg:last-child { grid-column: span 3; }
    .radio-switches { grid-column: span 5; }
}
@media (max-width: 767px) {
    .radio-scope { grid-column: span 8; }
    .radio-tuning { grid-column: span 4; }
    .radio-rotary-ring button { font-size: 10.5px; }
}
@media (max-width: 899px) { .log-controls { grid-template-columns: minmax(0, 1fr); } }
/* Phones: the knob moves below the display, which keeps the globe wide and the
   station details, with their arrows, in view beneath it. */
@media (max-width: 639px) {
    .radio-face { padding: 20px 10px; }
    .radio-scope, .radio-tuning, .radio-switches { grid-column: 1 / -1; }
    .radio-scope { order: -2; }
    .radio-counter { order: -1; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 10px; }
    .radio-dial-row { grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 6px; }
    .radio-readout { gap: 9px; }
    .radio-frequency { font-size: clamp(30px, 9vw, 54px); }
    .radio-vfd { font-size: 11.5px; }
    .radio-vfd > .radio-vfd-log { min-height: 1.45em; }
    .radio #map { flex: none; height: 340px; min-height: 0; }
    /* Beside its marker the popup would run off the globe, so pin it across the top. */
    .radio .maplibregl-popup { inset: 6px 6px auto; max-width: none !important; transform: none !important; }
    .radio .maplibregl-popup-tip { display: none; }
    .radio .maplibregl-popup .maplibregl-popup-content { width: 100%; max-height: 170px; padding: 8px 10px; font-size: 11px; line-height: 1.35; }
    .radio .maplibregl-popup-content > div { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 8px; overflow-wrap: anywhere; }
    .radio .maplibregl-popup-content > div > :is(:first-child, :last-child) { grid-column: 1 / -1; }
    .radio-gauges svg:first-child { grid-column: span 7; }
    .radio-gauges svg:last-child { grid-column: span 5; }
}
@media (prefers-reduced-motion: reduce) { .radio-knob-turn, .radio-lamp::before { transition: none; } }
</style>
