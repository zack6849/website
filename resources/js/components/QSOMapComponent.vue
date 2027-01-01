<template>
    <div class="space-y-4">
        <QSOPageIntro :last-imported-at="importedAt" />
        <QSOMapStats :stats="stats" />

        <p v-if="mapStatus === 'loading'" role="status" class="text-gray-500">
            Please wait, map loading...
        </p>
        <p v-else-if="mapStatus === 'failed'" role="alert" class="text-red-700">
            The map could not be loaded. You can still browse the contacts below, or reload the page to try again.
        </p>

        <section id="qso-map-shell" class="min-w-0 border border-gray-200 bg-white">
            <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-gray-200 px-3 py-2">
                <h2 class="text-base font-semibold text-gray-900">Map View</h2>
                <QSOMapFilters v-model="filters" :fields="['band', 'mode']" :bands="bands" :modes="modes" />
            </div>
            <div id="map" ref="mapContainer" />
            <div class="border-t border-gray-200 px-3 py-2">
                <QSOMapLegend :bands="legend.bands" :modes="legend.modes" />
            </div>
        </section>

        <QSOContactTable
            :contacts="contacts.features"
            :selected-id="selectedContactId"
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
                <div class="border-b border-gray-200 px-3 py-2">
                    <QSOMapFilters v-model="filters" :fields="['search', 'sort']" />
                </div>
            </template>
        </QSOContactTable>
    </div>
</template>

<script>
import axios from '../bootstrap';
import {contactId, contactRowId} from '../support/qso-map/contacts.mjs';
import {CONTACT_LIMIT, contactsUrl, DEFAULT_FILTERS, sortLabel} from '../support/qso-map/filters.mjs';
import {EMPTY_FEATURE_COLLECTION} from '../support/qso-map/geometry.mjs';
import {createMap, createPopup} from '../support/qso-map/maplibre.js';
import {createQsoMap} from '../support/qso-map/qsoMap.mjs';
import {createRequests} from '../support/qso-map/requests.mjs';
import {CLASSIC_THEME} from '../support/qso-map/themes.mjs';
import QSOContactTable from './qso-map/QSOContactTable.vue';
import QSOMapFilters from './qso-map/QSOMapFilters.vue';
import QSOMapLegend from './qso-map/QSOMapLegend.vue';
import QSOMapStats from './qso-map/QSOMapStats.vue';
import QSOPageIntro from './qso-map/QSOPageIntro.vue';

const SEARCH_DEBOUNCE_MS = 250;

// The plain ("classic") version of the radio page. Owns the page state (filters,
// results, selection) and passes it to the map (support/qso-map/qsoMap.mjs) and to
// the filter, legend and table components. QSORadioComponent extends this.
export default {
    name: 'QSOMapComponent',
    components: {QSOContactTable, QSOMapFilters, QSOMapLegend, QSOMapStats, QSOPageIntro},
    props: {
        mapboxKey: {type: String, default: ''},
        // Initial view: {lat, lng, zoom}
        config: {type: Object, required: true},
        // Home station marker: {lat, lng, label}
        qth: {type: Object, required: true},
        // Headline numbers from LogbookStatsService::summary()
        stats: {type: Object, required: true},
        // UTC, or null when unknown. Known from the start, so that the intro never grows.
        lastImportedAt: {type: String, default: null},
        // {bands: [{label, color}], modes: [{label, icon}]}
        legend: {type: Object, required: true},
        // Carried over from the other version of the page.
        initialFilters: {type: Object, default: () => ({})},
        initialContactId: {type: String, default: null},
    },
    data() {
        return {
            mapStatus: 'loading', // or 'ready', 'failed'
            bands: [],
            modes: [],
            filters: {...DEFAULT_FILTERS, ...this.initialFilters},
            contacts: EMPTY_FEATURE_COLLECTION,
            resultMeta: {total: 0, limit: CONTACT_LIMIT, last_imported_at: null},
            loadingContacts: false,
            contactsFailed: false,
            selectedContactId: null,
            hoveredContactId: null,
        };
    },
    computed: {
        importedAt() {
            return this.resultMeta.last_imported_at ?? this.lastImportedAt;
        },
        sortLabel() {
            return sortLabel(this.filters.sort);
        },
    },
    watch: {
        filters(current, previous) {
            if (contactsUrl(current) === contactsUrl(previous)) return;
            if (current.search !== previous.search) {
                this.queueLoadContacts();
            } else {
                this.loadContacts();
            }
        },
    },
    created() {
        // Not in data(): nothing renders from these.
        this.mapTheme = CLASSIC_THEME;
        this.contactToRestore = this.initialContactId;
        this.qsoMap = null;
        this.requests = null;
        this.searchTimeout = null;
        this.disposed = false;
    },
    mounted() {
        this.requests = createRequests({get: (url, options) => axios.get(url, options)});
        // The table must work even if the map cannot start (no WebGL, Mapbox down).
        this.loadContacts();
        this.loadFilterOptions();
        try {
            this.qsoMap = this.createMap();
        } catch (error) {
            console.error(error);
            this.mapStatus = 'failed';
            this.restoreContact();
        }
    },
    beforeUnmount() {
        this.disposed = true;
        clearTimeout(this.searchTimeout);
        this.requests.dispose();
        this.qsoMap?.dispose();
        this.qsoMap = null;
    },
    methods: {
        createMap() {
            return createQsoMap({
                map: createMap({
                    container: this.$refs.mapContainer,
                    config: this.config,
                    mapboxKey: this.mapboxKey,
                }),
                root: this.$refs.mapContainer,
                getQth: () => this.qth,
                modeIcons: this.legend.modes.map(({icon}) => icon),
                theme: this.mapTheme,
                createPopup,
                onReady: () => {
                    this.mapStatus = 'ready';
                    // The contacts may have arrived first.
                    this.drawContacts();
                    this.restoreContact();
                },
                onLoadError: () => {
                    this.mapStatus = 'failed';
                    this.restoreContact();
                },
                onSelect: this.selectFromMap,
                onDeselect: this.deselectContact,
            });
        },
        loadFilterOptions() {
            this.requests.load('bands', '/api/radio/bands', {
                onSuccess: data => { this.bands = data.filter(Boolean); },
            });
            this.requests.load('modes', '/api/radio/modes', {
                onSuccess: data => { this.modes = data.filter(Boolean); },
            });
        },
        loadContacts() {
            if (this.disposed) return;
            clearTimeout(this.searchTimeout);
            this.loadingContacts = true;
            this.requests.load('contacts', contactsUrl(this.filters), {
                onSuccess: data => {
                    this.contactsFailed = false;
                    this.showContacts(data);
                },
                onFailure: () => {
                    // Results for the previous filters would be misleading.
                    this.contactsFailed = true;
                    this.showContacts(null);
                },
                onSettled: () => { this.loadingContacts = false; },
            });
        },
        queueLoadContacts() {
            clearTimeout(this.searchTimeout);
            // An old response must not overwrite results during the search debounce.
            this.requests.invalidate('contacts');
            this.searchTimeout = setTimeout(() => this.loadContacts(), SEARCH_DEBOUNCE_MS);
        },
        showContacts(data) {
            const features = data?.features ?? [];
            this.contacts = {type: 'FeatureCollection', features};
            this.resultMeta = data?.meta ?? {
                total: features.length, limit: CONTACT_LIMIT, last_imported_at: null,
            };
            this.clearMissingContacts();
            this.drawContacts();
            this.restoreContact();
        },
        // Selects the carried-over contact once both the contacts and map are there.
        restoreContact() {
            if (!this.contactToRestore || this.mapStatus === 'loading' || this.contacts.features.length === 0) return;
            const contact = this.contacts.features.find(feature => contactId(feature) === this.contactToRestore);
            this.contactToRestore = null;
            if (contact) this.selectContact(contact);
        },
        drawContacts() {
            this.qsoMap?.setContacts(this.contacts);
            this.qsoMap?.highlight(this.hoveredContactId);
        },
        // Filtering can remove the selected or hovered contact from the results.
        clearMissingContacts() {
            const ids = new Set(this.contacts.features.map(contactId));
            if (!ids.has(this.hoveredContactId)) this.hoveredContactId = null;
            if (!ids.has(this.selectedContactId)) this.deselectContact();
        },
        selectFromTable(contact) {
            this.selectContact(contact);
            this.scrollTo('qso-map-shell', 'start');
        },
        selectFromMap(contact, clickedLngLat) {
            this.selectContact(contact, {popupLngLat: clickedLngLat});
            this.scrollTo(contactRowId(contact), 'nearest');
        },
        // options: see focus() in support/qso-map/selection.mjs
        selectContact(contact, options) {
            this.selectedContactId = contactId(contact);
            this.qsoMap?.select(contact, options);
        },
        deselectContact() {
            if (this.selectedContactId === null) return;
            this.selectedContactId = null;
            this.qsoMap?.deselect();
        },
        highlightContact(contact) {
            this.hoveredContactId = contact === null ? null : contactId(contact);
            this.qsoMap?.highlight(this.hoveredContactId);
        },
        scrollTo(elementId, block) {
            const selectedId = this.selectedContactId;
            this.$nextTick(() => {
                if (this.disposed || this.selectedContactId !== selectedId) return;
                document.getElementById(elementId)?.scrollIntoView({block, behavior: 'smooth'});
            });
        },
    },
};
</script>

<style>
/* MapLibre's own close button is tiny and jammed into the corner. */
.maplibregl-popup .maplibregl-popup-content {
    padding: 10px 12px;
    font-size: 12px;
    line-height: 1.4;
    color: #e6d9b4;
    background: #0f0e0c;
    border: 1px solid #5d8f85;
    border-radius: 6px;
    box-shadow: 0 4px 14px #000a;
}

.maplibregl-popup-content > div > :first-child {
    padding-right: 24px;
}

.maplibregl-popup .maplibregl-popup-close-button {
    top: 4px;
    right: 4px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    font-size: 20px;
    line-height: 1;
    color: #b9b094;
    border-radius: 4px;
}

.maplibregl-popup .maplibregl-popup-close-button:hover {
    color: #fff3d6;
    background: #35332b;
}

.maplibregl-popup-content b {
    color: #7fe9dc;
}

.maplibregl-popup[class*="anchor-top"] .maplibregl-popup-tip {
    border-bottom-color: #5d8f85;
}

.maplibregl-popup[class*="anchor-bottom"] .maplibregl-popup-tip {
    border-top-color: #5d8f85;
}

.maplibregl-popup.maplibregl-popup-anchor-left .maplibregl-popup-tip {
    border-right-color: #5d8f85;
}

.maplibregl-popup.maplibregl-popup-anchor-right .maplibregl-popup-tip {
    border-left-color: #5d8f85;
}

#map .maplibregl-ctrl-attrib {
    color: #b9b094;
    background: #15140fd9;
}

#map .maplibregl-ctrl-attrib a {
    color: inherit;
}

#map .maplibregl-ctrl-attrib-button {
    filter: invert(0.8);
}

#map {
    height: 68vh;
    /* Stars around the globe. */
    background-color: #0a0908;
    background-image:
        radial-gradient(circle at 17px 23px, #e6d9b4aa 0.8px, #0000 1.5px),
        radial-gradient(circle at 67px 83px, #7fe9dc66 1px, #0000 1.7px),
        radial-gradient(circle at 113px 47px, #e6d9b466 0.6px, #0000 1.2px);
    background-size: 173px 191px, 263px 277px, 337px 311px;
}

@media (max-width: 1279px) {
    #map {
        height: 58vh;
    }
}
</style>
