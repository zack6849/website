import test from 'node:test';
import assert from 'node:assert/strict';
import * as contactHelpers from '../../../resources/js/support/qso-map/contacts.mjs';
import * as filters from '../../../resources/js/support/qso-map/filters.mjs';
import * as logbook from '../../../resources/js/support/qso-map/logbook.mjs';
import * as tuning from '../../../resources/js/support/qso-radio/tuning.mjs';
import {feature} from './fakes.mjs';
import {loadComponent} from './sfc.mjs';

const contact = (id, properties) => feature(id, [0, 0], {band: '20M', mode: 'SSB', mode_label: 'Voice', distance: 100, ...properties});
const all = [
    contact(1, {to_callsign: 'K1ABC', distance: 500, comments: 'Nice QSO'}),
    contact(2, {to_country: 'Curaçao', distance: null, band: '40M'}),
    contact(3, {mode: 'FT8', mode_label: 'Digital', distance: 9000, park_reference: 'US-6891'}),
    contact(4, {distance: 500}),
];
const ids = changes => logbook.matchingContacts(all, {...filters.DEFAULT_FILTERS, ...changes}).map(({properties}) => properties.id);

test('the logbook filters and searches in the browser', () => {
    assert.deepEqual(ids({}), [1, 2, 3, 4]);
    assert.deepEqual(ids({band: '20M', mode: 'Voice'}), [1, 4]);
    assert.deepEqual(ids({mode: 'Digital'}), [3]);
    assert.deepEqual(ids({search: 'k1a'}), [1]);
    assert.deepEqual(ids({search: 'curacao'}), [2]);
    assert.deepEqual(ids({search: 'us-68'}), [3]);
    assert.deepEqual(ids({search: 'nowhere'}), []);
});

test('the logbook sorts with unknown distances last, and leaves its input alone', () => {
    assert.deepEqual(ids({sort: 'oldest'}), [4, 3, 2, 1]);
    assert.deepEqual(ids({sort: 'distance_desc'}), [3, 1, 4, 2]);
    assert.deepEqual(ids({sort: 'distance_asc'}), [1, 4, 3, 2]);
    assert.deepEqual(ids({}), [1, 2, 3, 4]);
});

test('paper logbook has pages, and turns to the selected contact', async () => {
    const {computed, watch, methods, data} = await loadComponent('qso-radio/RadioLogbook.vue', {
        ...contactHelpers, ...filters, QSOContactTable: {},
    });
    const contacts = Array.from({length: 120}, (_, index) => contact(index + 1));
    const book = {...data(), ...methods, contacts, selectedId: '75', filters: filters.DEFAULT_FILTERS, $refs: {}, $emit() {}};
    for (const name of ['pageCount', 'shown', 'summary']) Object.defineProperty(book, name, {get: computed[name]});
    watch.contacts.call(book);
    assert.equal(book.page, 2, 'results may arrive with a selection');
    assert.equal(book.summary, '51–100 of 120 contacts');
    book.turnTo(3);
    assert.equal(book.shown.length, 20);
    book.selectedId = '4';
    watch.selectedId.call(book);
    assert.equal(book.page, 1);
    book.selectedId = '75';
    book.update({sort: 'oldest'});
    watch.contacts.call(book);
    assert.equal(book.page, 1, 'sorting starts from the top');
    watch.contacts.call(book);
    assert.equal(book.page, 2);
});

test('radio loads the logbook once and applies the current filters when it arrives', async () => {
    const {methods} = await loadComponent('QSORadioComponent.vue', {
        ...contactHelpers, ...tuning, ...filters, ...logbook, QSOMapComponent: {}, RETRO_THEME: {},
        RadioCompass: {}, RadioCorkboard: {}, RadioCounterBox: {}, RadioDistanceMeter: {}, RadioLogbook: {}, RadioReadout: {},
        RadioRotarySwitch: {}, RadioScreen: {},
    });
    const requests = [], shown = [];
    const page = {
        ...methods, filters: filters.DEFAULT_FILTERS, logbook: null, loadingContacts: false,
        requests: {load: (key, url, callbacks) => requests.push({url, ...callbacks})},
        showContacts: data => shown.push(data && [data.features.length, data.meta.total]),
    };
    page.loadFilterOptions();
    page.loadContacts();
    page.filters = {...page.filters, band: '40M'};
    page.loadContacts();
    assert.deepEqual(requests.map(({url}) => url), ['/api/radio/qsos']);
    requests[0].onFailure();
    requests[0].onSettled();
    page.loadContacts();
    assert.equal(requests.length, 2, 'a failed load can be retried');
    requests[1].onSuccess({features: all, meta: {total: 4}});
    requests[1].onSettled();
    page.filters = {...page.filters, band: 'All'};
    page.loadContacts();
    assert.equal(requests.length, 2);
    assert.deepEqual(shown, [null, [1, 1], [4, 4]]);
});
