import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp} from 'vue';
import {renderToString} from 'vue/server-renderer';
import * as contacts from '../../../resources/js/support/qso-map/contacts.mjs';
import * as filters from '../../../resources/js/support/qso-map/filters.mjs';
import {iconUrl} from '../../../resources/js/support/qso-map/icons.mjs';
import {feature} from './fakes.mjs';
import {loadComponent} from './sfc.mjs';

const QSOBearing = await loadComponent('qso-map/QSOBearing.vue', contacts);
const QSOContactTable = await loadComponent('qso-map/QSOContactTable.vue', {...contacts, QSOBearing});
const QSOMapFilters = await loadComponent('qso-map/QSOMapFilters.vue', filters);
const QSOMapStats = await loadComponent('qso-map/QSOMapStats.vue', {...contacts, QSOBearing});
const QSOMapLegend = await loadComponent('qso-map/QSOMapLegend.vue', {iconUrl});

const render = (component, props) => renderToString(createSSRApp(component, props));

test('introduction mentions the last import only when it is known', async () => {
    const QSOPageIntro = await loadComponent('qso-map/QSOPageIntro.vue', {
        RelativeUTCTime: {format: value => `Imported ${value}`},
    });
    assert.match(await render(QSOPageIntro, {lastImportedAt: '2026-01-01'}), />Imported 2026-01-01</);
    assert.doesNotMatch(await render(QSOPageIntro, {}), /Imported/);
});

test('legend renders the supplied bands and mode icons', async () => {
    const html = await render(QSOMapLegend, {
        bands: [{label: '6M', color: '#123456'}],
        modes: [{label: 'Morse', icon: 'mode-morse'}],
    });
    assert.match(html, /background-color:#123456/);
    assert.match(html, />6M</);
    assert.match(html, /src="\/img\/radio-icons\/mode-morse\.svg"/);
    assert.match(html, />Morse</);
});

test('filters list every option', async () => {
    const props = {modelValue: {...filters.DEFAULT_FILTERS}, bands: ['10M', '20M', '80M'], modes: ['FT8']};
    const optionsIn = html => [...html.matchAll(/>([^<]+)<\/option>/g)].map(([, label]) => label);
    const map = await render(QSOMapFilters, {...props, fields: ['band', 'mode']});
    assert.deepEqual(optionsIn(map), ['All', '80M', '20M', '10M', 'All', 'FT8']);
    assert.doesNotMatch(map, /type="search"/);
    const logbook = await render(QSOMapFilters, {...props, fields: ['search', 'sort']});
    assert.deepEqual(optionsIn(logbook), ['Newest', 'Oldest', 'Longest distance (DX)', 'Shortest distance']);
    assert.match(logbook, /type="search"/);
});

test('a filter control replaces only its own field', () => {
    const emitted = [];
    const context = {
        modelValue: {...filters.DEFAULT_FILTERS, mode: 'FT8'},
        $emit: (...event) => emitted.push(event),
    };
    QSOMapFilters.methods.update.call(context, 'band', '20M');
    assert.deepEqual(emitted, [
        ['update:modelValue', {search: '', band: '20M', mode: 'FT8', sort: 'newest'}],
    ]);
});

test('table marks the selected row and shows contact details and the result summary', async () => {
    const props = {
        contacts: [
            feature(1, [-74, 42], {
                to_callsign: 'K1ABC', band: '20M', mode: 'SSB', category: 'POTA', to_country: 'Canada',
                distance: 12, bearing_degrees: 45, bearing_cardinal: 'NE', distance_estimated: true,
            }),
            feature(2),
        ],
        selectedId: '1', total: 10, limit: 200, sortLabel: 'Oldest',
    };
    const html = await render(QSOContactTable, props);
    assert.match(html, /<tr id="qso-row-1" class="bg-amber-100 /);
    assert.match(html, /<tr id="qso-row-2" class="bg-white /);
    for (const text of ['K1ABC', 'POTA', 'Canada', '~12 mi NE', 'Bearing NE (45°)', 'Showing 2 of 10 contacts', 'Oldest']) {
        assert.ok(html.includes(text), text);
    }
    assert.doesNotMatch(html, /Loading\.\.\.|No contacts found/);
    props.contacts[0].properties.comments = 'Special event';
    assert.match(await render(QSOContactTable, props), /Comments<[^]*>Special event</);
});

test('table distinguishes loading, failed, empty and complete results', async () => {
    const props = {contacts: [], selectedId: null, total: 0, limit: 200, sortLabel: 'Newest'};
    const loading = await render(QSOContactTable, {...props, loading: true});
    assert.match(loading, /Loading contacts\.\.\./);
    assert.doesNotMatch(loading, /No contacts found|0 contacts/);
    const failed = await render(QSOContactTable, {...props, failed: true});
    assert.match(failed, /role="alert"/);
    assert.match(failed, /Try again/);
    assert.doesNotMatch(failed, /No contacts found|0 contacts/);
    const empty = await render(QSOContactTable, props);
    assert.match(empty, /No contacts found/);
    assert.match(empty, /0 contacts/);
    const complete = await render(QSOContactTable, {...props, contacts: [feature(1)], total: 1});
    assert.match(complete, />1 contacts</);
    assert.doesNotMatch(complete, /First /);
});

test('each contact has a focusable control exposing whether it is selected', async () => {
    const html = await render(QSOContactTable, {
        contacts: [feature(1), feature(2)], selectedId: '1', total: 2, limit: 200, sortLabel: 'Newest',
    });
    assert.equal(html.match(/<button[^>]*aria-pressed="true"/g).length, 1);
    assert.equal(html.match(/<button[^>]*aria-pressed="false"/g).length, 1);
});

test('stats show a card per headline number, and nothing for an empty logbook', async () => {
    const stats = {
        total: 2499, regions: 96, first_contact_year: 2022,
        farthest_by_mode: [
            {mode: 'SSB', to_callsign: 'V51WW', to_country: 'Namibia', distance: 7405, bearing_degrees: 104, bearing_cardinal: 'ESE'},
            {mode: 'FT8', to_callsign: 'VK6AL', to_country: 'Australia', distance: 11285},
        ],
        latest: {to_callsign: 'NX9T', display_location: null, qso_date: '2026-04-09 22:44:00'},
    };
    const html = await render(QSOMapStats, {stats});
    assert.equal(html.match(/<dt/g).length, 4);
    for (const text of [(2499).toLocaleString(), 'Since 2022', '>96<', `${(7405).toLocaleString()} mi`,
        'V51WW, Namibia', contacts.formatDay('2026-04-09 22:44:00'), '>NX9T<']) {
        assert.ok(html.includes(text), text);
    }
    assert.match(html, /rotate\(104deg\)/);
    assert.match(html, />ESE</);
    assert.match(html, /aria-pressed="true"[^>]*>SSB</);
    assert.match(html, /aria-pressed="false"[^>]*>FT8</);
    const ft8 = await render({...QSOMapStats, data: () => ({farthestMode: 'FT8'})}, {stats});
    assert.match(ft8, /VK6AL, Australia/);
    assert.doesNotMatch(ft8, /V51WW|rotate\(/);
    const unknown = await render(QSOMapStats, {stats: {...stats, farthest_by_mode: []}});
    assert.equal(unknown.match(/<dt/g).length, 3);
    const empty = await render(QSOMapStats, {stats: {...stats, total: 0}});
    assert.doesNotMatch(empty, /<dl/);
});
