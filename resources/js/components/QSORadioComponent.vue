<template>
    <div class="isolate">
        <div class="radio-room">
            <div class="radio-desk">
                <RadioCorkboard>
                    <QSOPageIntro :last-imported-at="importedAt" />
                </RadioCorkboard>
                <RadioCounterBox :breakdown="breakdown" />
                <section id="qso-map-shell" class="radio-case radio" aria-label="Radio">
                    <div class="radio-panel radio-face">
                        <RadioScreen :status="mapStatus" :signal="tunedContactId">
                            <div id="map" ref="mapContainer" />
                        </RadioScreen>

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

                        <RadioCompass :contact="tuned" />
                        <RadioDistanceMeter :contact="tuned" />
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
import QSOMapComponent from './QSOMapComponent.vue';
import RadioCompass from './qso-radio/RadioCompass.vue';
import RadioCorkboard from './qso-radio/RadioCorkboard.vue';
import RadioCounterBox from './qso-radio/RadioCounterBox.vue';
import RadioDistanceMeter from './qso-radio/RadioDistanceMeter.vue';
import RadioLogbook from './qso-radio/RadioLogbook.vue';
import RadioReadout from './qso-radio/RadioReadout.vue';
import RadioRotarySwitch from './qso-radio/RadioRotarySwitch.vue';
import RadioScreen from './qso-radio/RadioScreen.vue';

// Tuning updates the display at once; the globe follows when it rests.
const TUNING_SETTLE_MS = 400;
const SEARCH_SETTLE_MS = 150;
// The popup is pinned across the top of the globe; see RadioScreen's styles. This is
// how far down it reaches at most, in pixels, at any width.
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
        RadioCompass, RadioCorkboard, RadioCounterBox, RadioDistanceMeter, RadioLogbook, RadioReadout,
        RadioRotarySwitch, RadioScreen,
    },
    props: {
        // From LogbookStatsService::breakdown()
        breakdown: {type: Array, required: true},
    },
    data() {
        return {tunedContactId: this.initialContactId};
    },
    computed: {
        workedBands() {
            const bands = new Set(this.breakdown.map(row => row.band));
            bands.delete(ALL);
            return byWavelength(bands);
        },
        bandOptions() {
            return [ALL, ...this.workedBands];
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
            return dialBands(this.stations, this.workedBands);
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
        // The breakdown, which comes with the page, already has the bands and modes.
        loadFilterOptions() {},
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

<style src="./qso-radio/radio.css"></style>

<style>
/* A dim room, from one side of the window to the other: a wall down to just behind
   the radio's base, then the top of the desk it stands on, where the logbook lies.
   Textures: dark_wood and painted_plaster_wall from polyhaven.com (CC0). */
.radio-room {
    --below: 48px;
    position: relative;
    /* Up to the page's title. */
    margin-top: -12px;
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

/* With room to spare, the scoreboard stands to the right of the radio instead of on top,
   with the corkboard on the wall above it. */
@media (min-width: 1280px) {
    .radio-desk {
        display: grid;
        grid-template-columns: minmax(0, 3fr) minmax(370px, 1fr);
        grid-template-rows: 1fr auto;
        gap: 20px;
    }

    .radio-desk > #qso-map-shell {
        grid-area: 1 / 1 / 3 / 2;
        align-self: end;
    }
}

.radio-face {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 16px 18px;
    padding: 26px;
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
    /* The names of the modes are longer than those of the bands. */
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    gap: 8px;
}

/* Tablets and unfolded phones. */
@media (max-width: 1023px) {
    .radio-face {
        gap: 12px;
        padding: 22px 14px;
    }

    .radio-compass {
        grid-column: span 3;
    }

    .radio-switches {
        grid-column: span 6;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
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

    .radio-meter {
        grid-column: span 7;
    }

    .radio-compass {
        grid-column: span 5;
    }
}
</style>
