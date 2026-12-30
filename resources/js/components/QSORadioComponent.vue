<template>
    <div class="isolate space-y-5">
        <QSOPageIntro :last-imported-at="resultMeta.last_imported_at" />

        <div class="radio-room">
            <div class="radio-desk">
                <RadioCounterBox :breakdown="breakdown" />
                <section id="qso-map-shell" class="radio-case radio" aria-label="Radio">
                    <div class="radio-face">
                        <div class="radio-scope">
                            <div class="radio-screen">
                                <div id="map" ref="mapContainer" />
                                <RadioStatic v-if="hasStatic" :strong="mapStatus !== 'ready'" :signal="tunedContactId" />
                            </div>
                            <div class="radio-screen-controls">
                                <p v-if="mapStatus === 'loading'" role="status">Please wait, map loading...</p>
                                <p v-else-if="mapStatus === 'failed'" role="alert">The map could not be loaded.</p>
                                <button
                                    type="button"
                                    role="switch"
                                    class="radio-lamp"
                                    :class="{'is-lit': hasStatic}"
                                    :aria-checked="hasStatic"
                                    @click="toggleStatic"
                                >
                                    Static
                                </button>
                            </div>
                        </div>

                        <RadioReadout
                            :contact="tuned"
                            :khz="tunedKhz"
                            :shared="shared"
                            :dial-bands="dialBands"
                            :busy="loadingContacts"
                            :index="tunedIndex"
                            :count="stations.length"
                            :tuning-text="tuningText"
                            @turn="turn"
                            @tune="tuneTo"
                        />

                        <RadioDistanceMeter :contact="tuned" />
                        <RadioCompass :contact="tuned" />
                        <div class="radio-switches">
                            <RadioRotarySwitch :model-value="filters.band" label="Band" :options="bandOptions" @update:model-value="setFilter({band: $event})" />
                            <RadioRotarySwitch :model-value="filters.mode" label="Mode" :options="modeOptions" @update:model-value="setFilter({mode: $event})" />
                        </div>
                    </div>
                </section>
            </div>

            <RadioLogbook
                v-model:filters="filters"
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
            />
        </div>
    </div>
</template>

<script>
import {contactId} from '../support/qso-map/contacts.mjs';
import {ALL, byWavelength} from '../support/qso-map/filters.mjs';
import {LOGBOOK_URL, matchingContacts} from '../support/qso-map/logbook.mjs';
import {RETRO_THEME} from '../support/qso-map/themes.mjs';
import {
    dialBands, formatMegahertz, kilohertz, sharedFrequency, tuningOrder, turnTo,
} from '../support/qso-radio/tuning.mjs';
import {saveWantsStatic, wantsStatic} from '../support/qso-radio/staticSetting.mjs';
import QSOMapComponent from './QSOMapComponent.vue';
import RadioCompass from './qso-radio/RadioCompass.vue';
import RadioCounterBox from './qso-radio/RadioCounterBox.vue';
import RadioDistanceMeter from './qso-radio/RadioDistanceMeter.vue';
import RadioLogbook from './qso-radio/RadioLogbook.vue';
import RadioReadout from './qso-radio/RadioReadout.vue';
import RadioRotarySwitch from './qso-radio/RadioRotarySwitch.vue';
import RadioStatic from './qso-radio/RadioStatic.vue';

// Tuning updates the display at once; the globe follows when it rests.
const TUNING_SETTLE_MS = 400;
const SEARCH_SETTLE_MS = 150;
// The popup is pinned across the top of the globe; see the styles below. This is how
// far down it reaches at most, in pixels, at any width.
const POPUP_HEIGHT = 145;

// The retro version of the radio page. It inherits the filters, results, map and
// selection from QSOMapComponent, and adds the radio's look and tuning. Unlike the
// plain version it loads the whole logbook once, and filters it here.
//
// The tuned contact is the one on the display. It is usually the selected one (the
// one on the map), but changes first while tuning, and is also set on opening.
export default {
    name: 'QSORadioComponent',
    extends: QSOMapComponent,
    components: {
        RadioCompass, RadioCounterBox, RadioDistanceMeter, RadioLogbook, RadioReadout, RadioRotarySwitch, RadioStatic,
    },
    props: {
        // From LogbookStatsService::breakdown()
        breakdown: {type: Array, required: true},
    },
    data() {
        return {tunedContactId: this.initialContactId, hasStatic: wantsStatic()};
    },
    computed: {
        bandOptions() {
            return [ALL, ...byWavelength(this.bands)];
        },
        modeOptions() {
            return [...new Set([ALL, ...this.breakdown.map(row => row.mode_type)])];
        },
        tunedContact() {
            return this.contacts.features.find(contact => contactId(contact) === this.tunedContactId);
        },
        tuned() {
            return this.tunedContact?.properties ?? {};
        },
        tunedKhz() {
            return kilohertz(this.tunedContact);
        },
        // The dial's order, whatever the logbook's.
        stations() {
            return tuningOrder(this.contacts.features);
        },
        // -1 when the tuned contact has no frequency.
        tunedIndex() {
            return this.stations.indexOf(this.tunedContact);
        },
        // The chosen band's scale, or every band when the switch is on All.
        dialBands() {
            if (this.filters.band !== ALL) return dialBands(this.stations, [this.filters.band]);
            const used = this.stations.map(({properties}) => properties.band);
            return dialBands(this.stations, byWavelength(new Set([...this.bands, ...used])));
        },
        shared() {
            return sharedFrequency(this.stations, this.tunedIndex);
        },
        // What the dial announces to screen readers.
        tuningText() {
            return [
                `${formatMegahertz(this.tunedKhz)} MHz`,
                this.tuned.to_callsign,
                this.tuned.display_location ?? this.tuned.to_country,
                this.shared && `${this.shared.position} of ${this.shared.count} on this frequency`,
            ].filter(Boolean).join(', ');
        },
    },
    created() {
        this.mapTheme = RETRO_THEME;
        this.settleTimeout = null;
        // Every contact, once loaded.
        this.logbook = null;
        // Whether the visitor chose the contact, rather than it being first in the list.
        this.hasTuned = this.initialContactId !== null;
        // The first results leave the globe on its opening view.
        this.hasResults = false;
    },
    beforeUnmount() {
        clearTimeout(this.settleTimeout);
    },
    methods: {
        toggleStatic() {
            this.hasStatic = !this.hasStatic;
            saveWantsStatic(this.hasStatic);
        },
        setFilter(changes) {
            this.filters = {...this.filters, ...changes};
        },
        // steps: contacts, or with coarse, whole frequencies.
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
        loadContacts() {
            if (this.disposed) return;
            clearTimeout(this.searchTimeout);
            if (this.logbook !== null) {
                this.showMatches();
                return;
            }
            // The filters are applied when it arrives, so they can change meanwhile.
            if (this.loadingContacts) return;
            this.loadingContacts = true;
            this.requests.load('contacts', LOGBOOK_URL, {
                onSuccess: data => {
                    this.contactsFailed = false;
                    this.logbook = data;
                    this.showMatches();
                },
                onFailure: () => {
                    this.contactsFailed = true;
                    this.showContacts(null);
                },
                onSettled: () => { this.loadingContacts = false; },
            });
        },
        queueLoadContacts() {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => this.loadContacts(), SEARCH_SETTLE_MS);
        },
        showMatches() {
            // Frozen, so that Vue does not make thousands of contacts reactive.
            const features = Object.freeze(matchingContacts(this.logbook.features, this.filters));
            this.showContacts({
                features,
                meta: {...this.logbook.meta, total: features.length, limit: features.length},
            });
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
                ...options,
                coveredTop: POPUP_HEIGHT,
            });
        },
        // The display shows the details, so the page need not scroll to the logbook.
        selectFromMap(contact, clickedLngLat) {
            this.selectContact(contact, {popupLngLat: clickedLngLat});
        },
    },
};
</script>

<style>
/* A dim room, from one side of the window to the other: a wall down to just behind
   the radio's base, then the top of the desk it stands on, where the logbook lies.
   Textures: dark_wood and painted_plaster_wall from polyhaven.com (CC0). */
.radio-room {
    --below: 48px;
    position: relative;
    padding: 36px 0 12px;
}

.radio-room::before,
.radio-desk::before {
    content: "";
    position: absolute;
    left: 50%;
    z-index: -1;
    width: 100vw;
    transform: translateX(-50%);
}

.radio-room::before {
    inset-block: 0 calc(-1 * var(--below));
    background:
        linear-gradient(#0a060499, #0a060459),
        url('../../img/radio-room/desk.webp') 50% 0 / 1100px;
}

.radio-desk {
    position: relative;
    margin-bottom: 56px;
}

.radio-desk::before {
    inset-block: -36px 26px;
    background:
        radial-gradient(ellipse at 50% 60%, #2b211880, #17110dd1 90%),
        url('../../img/radio-room/wall.webp') 50% 100% / 800px;
    box-shadow: 0 1px 0 #0a0604, 0 6px 14px #000c;
}

/* The scrollbar makes the window wider than the page. The window takes over the
   first of these, which could still be scrolled by script; the body's own cuts it off. */
html:has(.radio-room),
body:has(.radio-room) {
    overflow-x: clip;
}

/* With room to spare, the scoreboard stands to the right of the radio instead of on top. */
@media (min-width: 1280px) {
    .radio-desk {
        display: grid;
        grid-template-columns: minmax(0, 3fr) minmax(350px, 1fr);
        gap: 20px;
    }
}

/* Case: matte aluminium. */
.radio-case {
    position: relative;
    padding: 11px;
    border-radius: 12px;
    background: #aba89e;
    box-shadow: inset 0 0 0 1px #7d7a6f, 0 18px 30px -14px #000a;
}

/* Charcoal wrinkle paint. */
.radio-face {
    position: relative;
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 18px;
    padding: 26px;
    color: #e8e6dc;
    background:
        url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .35 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"),
        linear-gradient(#55534a, #46443d 30%, #3a3933);
    box-shadow: inset 0 0 0 1px #1b1a17, inset 0 2px 8px #000a;
}

/* Firefox on Android can leave hairline gaps inside large rounded boxes, which
   let the white page through. This plain square panel behind them keeps any gap dark. */
.radio-case::before {
    content: "";
    position: absolute;
    inset: 6px;
    z-index: -1;
    background: #45433c;
}

/* A screw in each corner. */
.radio-face::after {
    content: "";
    position: absolute;
    inset: 7px;
    pointer-events: none;
    --screw: radial-gradient(circle, #8d8a80 5px, #1b1a17 5.5px 6px, #0000 6.5px);
    background: var(--screw) 0 0, var(--screw) 100% 0, var(--screw) 0 100%, var(--screw) 100% 100%;
    background-size: 14px 14px;
    background-repeat: no-repeat;
}

.radio :focus-visible {
    outline: 2px solid #ffb057;
    outline-offset: 3px;
}

.radio-label {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #e8e6dc;
}

.radio-label.normal-case {
    text-transform: none;
}

/* Backlights coming up to temperature when the radio is switched on. */
@keyframes radio-lamps-warm {
    0% {
        filter: brightness(0.25);
    }

    12% {
        filter: brightness(0.6);
    }

    20% {
        filter: brightness(0.4);
    }

    100% {
        filter: none;
    }
}

.radio-scope {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    padding: 12px 12px 8px;
    background: #11100f;
    border-radius: 10px;
    box-shadow: inset 0 3px 10px #000, 0 0 0 1px #24231f;
}

.radio-screen-controls {
    display: flex;
    align-items: center;
    min-height: 32px;
    margin: 8px 4px 0;
}

.radio-screen-controls button {
    min-height: 32px;
    margin-left: auto;
    padding: 0 12px;
    background: #2c2b27;
    border-radius: 4px;
    box-shadow: 0 0 0 1px #55534a;
    cursor: pointer;
}

.radio-screen-controls button:hover {
    background: #3d3b35;
}

.radio-scope p {
    font-size: 13px;
    color: #b9b6ab;
}

.radio-screen {
    position: relative;
    display: grid;
    flex: 1;
    border-radius: 28px / 22px;
    overflow: hidden;
}

.radio #map {
    height: auto;
    min-height: clamp(480px, 32vw, 580px);
}

/* Makes up for the light the scanlines take. */
.radio .maplibregl-canvas {
    filter: brightness(1.25);
}

/* A picture tube: scanlines, and corners that fall off into the dark. Over the
   globe and its markers, but under the popup, which has to stay readable. */
.radio .maplibregl-canvas-container::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
        repeating-linear-gradient(#0000 0 2px, #0005 2px 4px),
        radial-gradient(ellipse at center, #0000 60%, #0009 100%);
}

/* On a small screen held close, the same lines are far too strong. */
@media (max-width: 1023px) {
    .radio .maplibregl-canvas {
        filter: brightness(1.1);
    }

    .radio .maplibregl-canvas-container::after {
        background:
            repeating-linear-gradient(#0000 0 2px, #0003 2px 3px),
            radial-gradient(ellipse at center, #0000 60%, #0009 100%);
    }
}

.radio-readout {
    grid-column: 1 / -1;
}

.radio-meter {
    grid-column: span 3;
}

.radio-compass {
    grid-column: span 2;
}

.radio-switches {
    grid-column: span 7;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: 8px;
}

/* Shared by both gauges: a backlit amber face. */
.radio-gauge {
    width: 100%;
    height: 100%;
    color: #1a1206;
    fill: currentColor;
    animation: radio-lamps-warm 1.6s ease-out;
}

/* The details are pinned across the top of the globe, out of the way of the path,
   instead of hanging off the marker. */
.radio .maplibregl-popup {
    inset: 14px 14px auto;
    max-width: none !important;
    transform: none !important;
}

.radio .maplibregl-popup-tip {
    display: none;
}

.radio .maplibregl-popup .maplibregl-popup-content {
    width: 100%;
    max-height: 170px;
    padding: 10px 14px;
    overflow-y: auto;
}

.radio .maplibregl-popup-content > div {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0 16px;
    overflow-wrap: anywhere;
}

.radio .maplibregl-popup-content > div > :is(:first-child, :last-child) {
    grid-column: 1 / -1;
}

/* Shared by every knob: fluted black skirt, spun-aluminium face. The light stays put as they turn. */
.radio-knob {
    display: block;
    aspect-ratio: 1;
    border-radius: 50%;
    background:
        radial-gradient(#1d1c1a 0 60%, #0000 61%),
        repeating-conic-gradient(#0f0e0d 0 5deg, #45433d 7deg, #0f0e0d 10deg);
    box-shadow: 0 6px 10px #000a, 0 1px 0 #ffffff30;
}

.radio-knob > span {
    position: absolute;
    border-radius: 50%;
}

.radio-knob-turn {
    inset: 0;
    transition: transform 0.2s;
}

.radio-knob-face {
    background:
        repeating-radial-gradient(circle, #0000 0 1px, #0000000f 1px 2px),
        conic-gradient(from 20deg, #f6f5f0, #a19e94 12%, #dddbd2 24%, #8f8c82 38%, #f1efe9 50%, #a19e94 62%, #dddbd2 74%, #8f8c82 88%, #f6f5f0);
    box-shadow: 0 0 0 1px #0b0a09, inset 0 0 3px #0008;
}

/* Tablets and unfolded phones. */
@media (max-width: 1023px) {
    .radio .maplibregl-popup-content > div {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .radio {
        padding: 6px;
    }

    .radio-face {
        gap: 12px;
        padding: 22px 14px;
    }

    .radio-scope {
        padding: 8px;
    }

    .radio #map {
        min-height: 340px;
    }

    .radio-meter {
        grid-column: span 4;
    }

    .radio-compass {
        grid-column: span 3;
    }

    .radio-switches {
        grid-column: span 5;
    }
}

/* Phones. */
@media (max-width: 639px) {
    .radio-face {
        padding: 20px 10px;
    }

    .radio-switches {
        grid-column: 1 / -1;
    }

    .radio #map {
        height: 340px;
        min-height: 0;
    }

    .radio .maplibregl-popup {
        inset: 6px 6px auto;
    }

    .radio .maplibregl-popup .maplibregl-popup-content {
        padding: 8px 10px;
        font-size: 11px;
        line-height: 1.35;
    }

    .radio .maplibregl-popup-content > div {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0 8px;
    }

    .radio-meter {
        grid-column: span 7;
    }

    .radio-compass {
        grid-column: span 5;
    }
}

@media (prefers-reduced-motion: reduce) {
    .radio-knob-turn {
        transition: none;
    }

    .radio-gauge {
        animation: none;
    }
}
</style>
