<template>
    <div class="space-y-4">
        <!-- Pulled up towards the page title, which the shared layout spaces for denser pages. -->
        <div class="-mt-5">
            <p class="text-lg leading-snug text-gray-900 sm:text-xl">
                One of my hobbies is <a target="_blank" rel="noopener noreferrer" href="https://en.wikipedia.org/wiki/Amateur_radio" class="text-brand-700 underline hover:text-brand-900">Ham Radio</a>.
            </p>
            <p class="mt-1 max-w-prose text-base text-gray-600">
                This logbook shows stations and parks I have contacted, with a map view for each contact.
            </p>
            <p v-if="lastImportSummary" class="mt-2 text-xs text-gray-500" v-text="lastImportSummary" />
        </div>

        <QSOMapStats :stats="stats" />

        <QSOMapFilters v-model="filters" :bands="bands" :modes="modes" />

        <p v-if="mapStatus === 'loading'" role="status" class="text-gray-500">
            Please wait, map loading...
        </p>
        <p v-else-if="mapStatus === 'failed'" role="alert" class="text-red-700">
            The map could not be loaded. You can still browse the contacts below, or reload the page to try again.
        </p>

        <div class="space-y-4">
            <section id="qso-map-shell" class="min-w-0 border border-gray-200 bg-white">
                <div class="flex items-center justify-between border-b border-gray-200 px-3 py-2">
                    <h2 class="text-base font-semibold text-gray-900">Map View</h2>
                    <span class="text-sm text-gray-500">Newer contacts are larger and brighter</span>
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
            />
        </div>
    </div>
</template>

<script>
import axios from '../bootstrap';
import RelativeUTCTime from '../support/RelativeUTCTime';
import {contactId, contactRowId} from '../support/qso-map/contacts.mjs';
import {CONTACT_LIMIT, contactsUrl, DEFAULT_FILTERS, sortLabel} from '../support/qso-map/filters.mjs';
import {EMPTY_FEATURE_COLLECTION} from '../support/qso-map/geometry.mjs';
import {createMap, createPopup} from '../support/qso-map/maplibre.js';
import {OUTDOORS_THEME} from '../support/qso-map/themes.mjs';
import {createQsoMap} from '../support/qso-map/qsoMap.mjs';
import {createRequests} from '../support/qso-map/requests.mjs';
import QSOContactTable from './qso-map/QSOContactTable.vue';
import QSOMapFilters from './qso-map/QSOMapFilters.vue';
import QSOMapLegend from './qso-map/QSOMapLegend.vue';
import QSOMapStats from './qso-map/QSOMapStats.vue';

const SEARCH_DEBOUNCE_MS = 250;

// Owns the page state (filters, results, selection) and passes it to the map
// (support/qso-map/qsoMap.mjs) and to the filter, legend and table components.
export default {
    name: 'QSOMapComponent',
    components: {QSOContactTable, QSOMapFilters, QSOMapLegend, QSOMapStats},
    props: {
        mapboxKey: {type: String, default: ''},
        // Initial view: {lat, lng, zoom}
        config: {type: Object, required: true},
        // Home station marker: {lat, lng, label}
        qth: {type: Object, required: true},
        // Headline numbers from LogbookStatsService::summary()
        stats: {type: Object, required: true},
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
        sortLabel() {
            return sortLabel(this.filters.sort);
        },
        lastImportSummary() {
            if (!this.resultMeta.last_imported_at) return '';
            return RelativeUTCTime.format(this.resultMeta.last_imported_at);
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
        this.mapTheme = OUTDOORS_THEME;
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
        this.requests.load('bands', '/api/radio/bands', {
            onSuccess: data => { this.bands = data.filter(Boolean); },
        });
        this.requests.load('modes', '/api/radio/modes', {
            onSuccess: data => { this.modes = data.filter(Boolean); },
        });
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
                root: this.$el,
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
            if (contact) this.selectContact(contact, {fly: true, animate: true});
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
            this.selectContact(contact, {fly: true, animate: true});
            this.scrollTo('qso-map-shell', 'start');
        },
        selectFromMap(contact, clickedLngLat) {
            this.selectContact(contact, {popupLngLat: clickedLngLat, animate: true});
            this.scrollTo(contactRowId(contact), 'nearest');
        },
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
.maplibregl-popup .maplibregl-popup-content { padding: 10px 12px; border-radius: 6px; }
.maplibregl-popup-content > div > :first-child { padding-right: 24px; }
.maplibregl-popup .maplibregl-popup-close-button { top: 4px; right: 4px; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; font-size: 20px; line-height: 1; color: #4b5563; border-radius: 4px; }
.maplibregl-popup .maplibregl-popup-close-button:hover { color: #111827; background: #e5e7eb; }

#map {
    height: 68vh;
    background-color: #030712;
    background-image:
        radial-gradient(circle at 17px 23px, rgba(255, 255, 255, 0.85) 0.8px, transparent 1.5px),
        radial-gradient(circle at 67px 83px, rgba(191, 219, 254, 0.65) 1px, transparent 1.7px),
        radial-gradient(circle at 113px 47px, rgba(255, 255, 255, 0.45) 0.6px, transparent 1.2px),
        radial-gradient(ellipse at 70% 20%, #172554 0%, transparent 65%);
    background-size: 173px 191px, 263px 277px, 337px 311px, 100% 100%;
}

@media (max-width: 1279px) {
    #map {
        height: 58vh;
    }
}
</style>
