import {OUTDOORS_THEME} from '../../../resources/js/support/qso-map/themes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {reactive} from 'vue';
import * as contactHelpers from '../../../resources/js/support/qso-map/contacts.mjs';
import * as filterHelpers from '../../../resources/js/support/qso-map/filters.mjs';
import {EMPTY_FEATURE_COLLECTION} from '../../../resources/js/support/qso-map/geometry.mjs';
import {createQsoMap} from '../../../resources/js/support/qso-map/qsoMap.mjs';
import {createRequests} from '../../../resources/js/support/qso-map/requests.mjs';
import {Events, FakeMap, deferred, feature, timers} from './fakes.mjs';
import {loadComponent} from './sfc.mjs';

class FakePopup {
    setLngLat(coordinates) { this.coordinates = coordinates; return this; }
    setHTML(html) { this.html = html; return this; }
    addTo(map) { map.record('popup', this); return this; }
    remove() { this.removed = true; }
}

// Run the real component script and map modules, replacing only MapLibre and
// the network. This keeps the wiring under test without WebGL or a DOM.
let map;
let createMapError = null;
const options = await loadComponent('QSOMapComponent.vue', {
    ...contactHelpers, ...filterHelpers, EMPTY_FEATURE_COLLECTION, createQsoMap, createRequests,
    createMap(settings) { if (createMapError) throw createMapError; map = new FakeMap(settings); return map; },
    createPopup: () => new FakePopup(),
    OUTDOORS_THEME,
    RelativeUTCTime: {format: value => `Imported ${value}`},
    QSOContactTable: {}, QSOMapFilters: {}, QSOMapLegend: {}, QSOMapStats: {},
});
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(t, {autoImages = true, props = {}} = {}) {
    const browser = new Events();
    const clock = timers();
    const frames = new Map();
    let frameId = 0;
    const images = [], requests = [], scrolls = [];
    browser.matchMedia = () => ({matches: false});
    browser.setTimeout = clock.setTimer;
    browser.clearTimeout = clock.clearTimer;
    const globals = {
        window: browser,
        document: {
            hidden: false,
            getElementById: id => ({scrollIntoView: settings => scrolls.push([id, settings])}),
        },
        Image: class {
            constructor() { images.push(this); }
            set src(url) {
                this.url = url;
                if (autoImages) queueMicrotask(() => this.onload?.());
            }
        },
        requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
        cancelAnimationFrame(frame) { frames.delete(frame); },
        axios: {
            get(url, settings) {
                const request = {...deferred(), url, ...settings};
                requests.push(request);
                return request.promise;
            },
        },
    };
    const originals = new Map();
    for (const [key, value] of Object.entries(globals)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        originals.set(key, original);
        Object.defineProperty(globalThis, key, {value, configurable: true, writable: true});
    }
    const component = reactive({
        initialFilters: {}, initialContactId: null, ...props,
        ...options.data.call({initialFilters: {}, ...props}),
        mapboxKey: 'test-key', config: {lng: -75, lat: 40, zoom: 2.5},
        qth: {lng: -75, lat: 40},
        legend: {bands: [], modes: ['phone', 'digital', 'sstv', 'other'].map(name => ({icon: `mode-${name}`}))},
        $el: new Events(), $refs: {mapContainer: {}},
        $nextTick: callback => Promise.resolve().then(callback),
    });
    for (const [key, method] of Object.entries(options.methods)) component[key] = method.bind(component);
    for (const [key, computed] of Object.entries(options.computed)) {
        Object.defineProperty(component, key, {get: () => computed.call(component), configurable: true});
    }
    // Vue runs the filters watcher when v-model replaces the object.
    const setFilters = changes => {
        const previous = component.filters;
        component.filters = {...previous, ...changes};
        options.watch.filters.call(component, component.filters, previous);
    };
    options.created.call(component);
    options.mounted.call(component);
    t.after(() => {
        try {
            if (!component.disposed) options.beforeUnmount.call(component);
        } finally {
            for (const [key, original] of originals) {
                if (original) Object.defineProperty(globalThis, key, original);
                else delete globalThis[key];
            }
        }
    });
    return {component, map, setFilters, browser, clock, frames, images, requests, scrolls};
}

test('component coordinates map setup, hover, selection, result updates and teardown', async t => {
    const f = fixture(t);
    const {component, map} = f;
    assert.equal(map.options.container, component.$refs.mapContainer);
    assert.equal(map.options.config.zoom, 2.5);
    assert.equal(map.options.mapboxKey, 'test-key');
    await map.emit('load');
    assert.equal(component.mapStatus, 'ready');
    assert.equal(map.sources.size, 3);
    assert.equal(map.layers.size, 9);
    assert.equal(map.images.size, 5);
    assert.equal(f.frames.size, 1);
    assert.deepEqual(f.requests.map(request => request.url), [
        '/api/radio/qsos/band/All/mode/All?limit=200&sort=newest', '/api/radio/bands', '/api/radio/modes',
    ]);
    f.requests[1].resolve({status: 200, data: ['', '20M']});
    f.requests[2].resolve({status: 200, data: [null, 'FT8']});
    const contacts = {type: 'FeatureCollection', features: [feature(1), feature(2, [-70, 30])],
        meta: {total: 10, returned: 2, limit: 200, last_imported_at: 'date'}};
    assert.equal(component.loadingContacts, true);
    f.requests[0].resolve({status: 200, data: contacts});
    await flush();
    assert.deepEqual(component.bands, ['20M']);
    assert.deepEqual(component.modes, ['FT8']);
    assert.equal(component.resultMeta.total, 10);
    assert.equal(component.loadingContacts, false);
    assert.equal(component.lastImportSummary, 'Imported date');
    assert.deepEqual(map.getSource('qsos').data.features.map(({properties}) => properties.id), [1, 2]);

    const [first, second] = component.contacts.features;
    component.selectFromTable(first);
    await Promise.resolve();
    assert.equal(component.selectedContactId, '1');
    assert.deepEqual(f.scrolls[0], ['qso-map-shell', {block: 'start', behavior: 'smooth'}]);
    assert.equal(map.getSource('selected-qso-path').data.features.length, 1);
    component.highlightContact(second);
    const filterOf = layer => map.calls.findLast(call => call[0] === 'setFilter' && call[1] === layer)[2][2][1];
    assert.deepEqual(filterOf('qso-highlight'), ['2']);
    // Hovering another contact must not shrink the selected one back to a dot.
    assert.deepEqual(filterOf('qso-focused-badge'), ['1', '2']);
    component.highlightContact(null);
    assert.deepEqual(filterOf('qso-highlight'), ['1']);
    assert.deepEqual(filterOf('qso-focused-icon'), ['1']);
    f.clock.run(875);
    f.clock.run(1525);
    assert.equal(map.calls.at(-1)[0], 'popup');

    map.rendered = [{...feature(1), layer: {id: 'qsos'}}, {...feature(2), layer: {id: 'qso-badge'}}];
    await map.emit('click', {point: {}, lngLat: {lng: -74}});
    assert.equal(component.selectedContactId, '1');
    await flush();
    assert.deepEqual(f.scrolls[1], ['qso-row-1', {block: 'nearest', behavior: 'smooth'}]);
    await map.emit('mousemove', {point: {}});
    assert.equal(map.canvas.style.cursor, 'pointer');
    await map.emit('mouseout');
    assert.equal(map.canvas.style.cursor, '');
    map.rendered = [];
    await map.emit('click', {point: {}});
    assert.equal(component.selectedContactId, null);
    assert.equal(f.clock.callbacks.size, 0);
    assert.equal(map.getSource('selected-qso-path').data.features.length, 0);

    component.qth = {lng: -74, lat: 42};
    component.selectFromTable(feature(1));
    assert.equal(map.calls.at(-1)[0], 'flyTo');
    assert.equal(map.calls.at(-1)[1].duration, 650);
    options.beforeUnmount.call(component);
    assert.equal(map.removed, true);
    assert.equal(map.listenerCount(), 0);
    assert.equal(f.frames.size, 0);
    assert.equal(f.browser.listenerCount() + component.$el.listenerCount(), 0);
});

test('unmount during icon initialization prevents setup and every pending AJAX callback', async t => {
    const f = fixture(t, {autoImages: false});
    const loading = f.map.emit('load');
    assert.equal(f.images.length, 5);
    const callbacks = f.images.map(image => image.onload);
    options.beforeUnmount.call(f.component);
    callbacks.forEach(callback => callback());
    f.requests.forEach(request => request.resolve({status: 200, data: ['unexpected']}));
    await loading;
    await flush();
    assert.equal(f.component.mapStatus, 'loading');
    assert.deepEqual(f.component.bands, []);
    assert.deepEqual(f.component.modes, []);
    assert.equal(f.map.sources.size, 0);
    assert.equal(f.map.layers.size, 0);
    assert.equal(f.map.listenerCount(), 0);
    assert.equal(f.clock.callbacks.size, 0);
    assert.equal(f.frames.size, 0);
});

test('search debounce invalidates old responses; filtering removes stale selection/hover and popup timers', async t => {
    const f = fixture(t);
    await f.map.emit('load');
    f.component.selectContact(feature(1), {animate: true});
    f.component.highlightContact(feature(1));
    f.setFilters({search: 'new'});
    assert.equal(f.requests[0].signal.aborted, true);
    f.requests[0].resolve({status: 200, data: {features: [feature(99)]}});
    await flush();
    assert.equal(f.component.contacts.features.length, 0);
    // A band/sort change during debounce loads immediately and cancels its timer.
    f.setFilters({band: '20M'});
    assert.ok(f.requests[3].url.includes('/band/20M/') && f.requests[3].url.includes('search=new'));
    // A response without metadata still produces a usable summary.
    f.requests[3].resolve({status: 200, data: {features: [feature(2)]}});
    await flush();
    assert.equal(f.component.selectedContactId, null);
    assert.equal(f.component.hoveredContactId, null);
    assert.equal(f.component.contacts.features.length, 1);
    assert.equal(f.component.resultMeta.total, 1);
    assert.equal(f.clock.callbacks.size, 0);
    // Re-emitting identical filters is not a change.
    f.setFilters({});
    await new Promise(resolve => setTimeout(resolve, 275));
    assert.equal(f.requests.length, 4);
});

test('a debounced search loads once, and clearing it reloads everything', async t => {
    const f = fixture(t);
    await f.map.emit('load');
    f.setFilters({search: 'K'});
    f.setFilters({search: 'K1'});
    assert.equal(f.requests.length, 3);
    await new Promise(resolve => setTimeout(resolve, 275));
    assert.equal(f.requests.length, 4);
    assert.ok(f.requests[3].url.includes('search=K1'));
    f.setFilters({search: ''});
    await new Promise(resolve => setTimeout(resolve, 275));
    assert.equal(f.requests.length, 5);
    assert.equal(f.requests[4].url, f.requests[0].url);
});

test('results fetched before the map finishes loading are drawn once it is ready', async t => {
    const f = fixture(t);
    f.requests[0].resolve({status: 200, data: {features: [feature(5)]}});
    await flush();
    assert.equal(f.component.contacts.features.length, 1);
    await f.map.emit('load');
    assert.equal(f.map.getSource('qsos').data.features.length, 1);
    assert.equal(f.requests.length, 3);
});

test('a failed contacts request clears old results and can be retried', async t => {
    t.mock.method(console, 'error', () => {});
    const f = fixture(t);
    f.requests[0].resolve({status: 200, data: {features: [feature(1)]}});
    await flush();
    f.setFilters({band: '20M'});
    f.requests[3].reject(new Error('offline'));
    await flush();
    assert.equal(f.component.contactsFailed, true);
    assert.equal(f.component.loadingContacts, false);
    assert.equal(f.component.contacts.features.length, 0);
    f.component.loadContacts();
    f.requests[4].resolve({status: 200, data: {features: [feature(2)]}});
    await flush();
    assert.equal(f.component.contactsFailed, false);
    assert.equal(f.component.contacts.features.length, 1);
});

test('map errors before setup are reported, but a later load recovers and later errors are ignored', async t => {
    t.mock.method(console, 'error', () => {});
    const f = fixture(t);
    await f.map.emit('error', {error: new Error('style')});
    assert.equal(f.component.mapStatus, 'failed');
    await f.map.emit('load');
    assert.equal(f.component.mapStatus, 'ready');
    await f.map.emit('error', {error: new Error('tile')});
    assert.equal(f.component.mapStatus, 'ready');
});

test('contacts stay usable when the map cannot be created', async t => {
    t.mock.method(console, 'error', () => {});
    createMapError = new Error('no WebGL');
    t.after(() => { createMapError = null; });
    const {component, requests} = fixture(t);
    assert.equal(component.mapStatus, 'failed');
    requests[0].resolve({status: 200, data: {features: [feature(1)]}});
    await flush();
    component.selectFromTable(component.contacts.features[0]);
    assert.equal(component.selectedContactId, '1');
    component.deselectContact();
    assert.equal(component.contacts.features.length, 1);
});

test('filters and the selected contact carry over from the other version of the page', async t => {
    const f = fixture(t, {props: {initialFilters: {band: '20M'}, initialContactId: '2'}});
    const request = f.requests.find(({url}) => url.includes('/qsos/'));
    assert.match(request.url, /band\/20M\//);
    request.resolve({status: 200, data: {type: 'FeatureCollection', features: [feature(1), feature(2)], meta: {total: 2, limit: 200, last_imported_at: null}}});
    await flush();
    assert.equal(f.component.selectedContactId, null, 'waits for the map');
    await f.map.emit('load');
    await flush();
    assert.equal(f.component.selectedContactId, '2');
    f.component.deselectContact();
    f.component.showContacts({features: [feature(2)]});
    assert.equal(f.component.selectedContactId, null, 'only once');
});
