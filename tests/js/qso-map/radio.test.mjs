import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp} from 'vue';
import {renderToString} from 'vue/server-renderer';
import * as contacts from '../../../resources/js/support/qso-map/contacts.mjs';
import * as angles from '../../../resources/js/support/qso-radio/angles.mjs';
import * as tuning from '../../../resources/js/support/qso-radio/tuning.mjs';
import * as filters from '../../../resources/js/support/qso-map/filters.mjs';
import {saveWantsStatic, wantsStatic} from '../../../resources/js/support/qso-radio/staticSetting.mjs';
import * as segments from '../../../resources/js/support/qso-radio/segments.mjs';
import * as motion from '../../../resources/js/support/qso-radio/motion.mjs';
import * as tubeShapes from '../../../resources/js/support/qso-radio/tubeShapes.mjs';
import {feature} from './fakes.mjs';
import {loadComponent} from './sfc.mjs';

const render = (component, props) => renderToString(createSSRApp(component, props));

test('angles run clockwise from the top and turns take the short way round', () => {
    assert.deepEqual(angles.pointOnDial([10, 10], 5, 0), [10, 5]);
    assert.deepEqual(angles.pointOnDial([10, 10], 5, 90), [15, 10]);
    assert.equal(angles.shortestTurn(350, 10), 20);
    assert.equal(angles.shortestTurn(10, 350), -20);
    assert.equal(angles.shortestTurn(730, 0), -10);
    assert.equal(angles.tickPath([10, 10], 2, 5, 90), 'M12,10L15,10');
});

test('nixie digits stay readable to assistive technology', async () => {
    const html = await render(await loadComponent('qso-radio/NixieDisplay.vue', {...motion, ...tubeShapes}), {value: '7,405'});
    assert.match(html, /sr-only">7,405</);
    assert.equal(html.match(/nixie-core/g).length, 5, 'the comma is lit too');
    assert.equal(html.match(/<svg/g).length, 5);
    assert.equal(html.match(/nixie-tube/g).length, 4);
});

test('meter needle bounces visibly even on short moves, stays between its pegs and settles', () => {
    const pegs = [-53, 53];
    for (const [from, to] of [[-24, -28], [-28, -24], [-48, 46], [46, -48], [0, 1]]) {
        const swing = angles.needleSwing(from, to, pegs);
        assert.equal(swing[0], from);
        assert.equal(swing.at(-1), to);
        assert.ok(swing.every(angle => angle >= pegs[0] && angle <= pegs[1]));
        const direction = Math.sign(to - from);
        assert.ok(Math.max(...swing.map(angle => (angle - to) * direction)) > 4, `${from} to ${to} overshoots`);
        assert.ok(Math.abs(swing.at(-2) - to) < 1.5, 'nearly at rest by the end');
    }
});

test('gauges describe the contact and tolerate a missing one', async () => {
    const RadioDistanceMeter = await loadComponent('qso-radio/RadioDistanceMeter.vue', {...contacts, ...angles, ...motion});
    const farthest = await render(RadioDistanceMeter, {contact: {distance: 12500}});
    assert.match(farthest, /Distance 12,500 mi/);
    assert.match(farthest, /rotate\(48deg\)/, 'full scale');
    assert.match(await render(RadioDistanceMeter, {contact: {distance: 0}}), /rotate\(-48deg\)/);
    assert.match(await render(RadioDistanceMeter, {}), /Distance -/);

    const RadioCompass = await loadComponent('qso-radio/RadioCompass.vue', {...contacts, ...angles});
    const southeast = await render(RadioCompass, {contact: {bearing_degrees: 103, bearing_cardinal: 'ESE'}});
    assert.match(southeast, /Bearing ESE \(103°\)/);
    assert.match(southeast, /rotate\(103deg\)/);
    const unknown = await render(RadioCompass, {});
    assert.match(unknown, /Bearing unknown/);
    assert.doesNotMatch(unknown, /radio-needle/);
});

test('readout shows the station, its place on a shared frequency, and which way it can tune', async () => {
    const NixieDisplay = await loadComponent('qso-radio/NixieDisplay.vue', {...motion, ...tubeShapes});
    const RadioSegmentText = await loadComponent('qso-radio/RadioSegmentText.vue', segments);
    const RadioReadout = await loadComponent('qso-radio/RadioReadout.vue', {...tuning, ...segments, RadioSegmentText, NixieDisplay, RadioDial: {template: '<i />'}});
    const contact = {to_callsign: 'K1ABC', to_country: 'Canada', band: '20M', mode: 'FT8', qso_date: '2026-04-09 22:33:00', park_reference: 'US-1'};
    const html = await render(RadioReadout, {contact, khz: 14076, shared: {position: 2, count: 3}, dialBands: [], index: 0, count: 2});
    for (const text of ['14.076', 'K1ABC', ' 20M FT8', 'Canada', '2026-04-09 22:33 UTC', '    2/3']) {
        assert.ok(html.includes(`>${text}<`), text);
    }
    assert.match(html, /Previous contact" aria-disabled="true"/);
    assert.match(html, /Next contact" aria-disabled="false"/);
    assert.match(html, /class="is-lit radio-lamp">Park</);
    const empty = await render(RadioReadout, {contact: {}, dialBands: []});
    assert.match(empty, />No signal</);
    assert.equal(empty.match(/nixie-core/g).length, 1, 'only the decimal point is lit');
    assert.doesNotMatch(empty, / UTC/);
});

test('paper logbook changes one filter at a time', async () => {
    const {methods, computed} = await loadComponent('qso-radio/RadioLogbook.vue', {...filters, QSOContactTable: {}});
    const emitted = [];
    const logbook = {...methods, filters: {...filters.DEFAULT_FILTERS, band: '20M'}, $emit: (...event) => emitted.push(event)};
    logbook.update({sort: 'oldest'});
    computed.search.set.call(logbook, 'park');
    assert.deepEqual(emitted, [
        ['update:filters', {search: '', band: '20M', mode: 'All', sort: 'oldest'}],
        ['update:filters', {search: 'park', band: '20M', mode: 'All', sort: 'newest'}],
    ]);
});

test('rotary switch offers each option and marks the current one', async () => {
    const RadioRotarySwitch = await loadComponent('qso-radio/RadioRotarySwitch.vue', {...filters, ...angles});
    const html = await render(RadioRotarySwitch, {label: 'Band', modelValue: '20M', options: ['All', '80M', '20M', '10M']});
    assert.deepEqual([...html.matchAll(/aria-label="(\w+)" aria-pressed="(\w+)"/g)].map(match => match.slice(1)), [
        ['All', 'false'], ['80M', 'false'], ['20M', 'true'], ['10M', 'false'],
    ]);
    assert.match(html, />20</, 'bands are printed without their unit');
});

const station = (id, frequency, qso_date = '2026-01-01', band = '20M') => (
    feature(id, [-74, 42], {frequency, qso_date, band, to_callsign: `CALL${id}`})
);
const ids = features => features.map(({properties}) => properties.id);

test('stations run up in frequency, newest first where they share one', () => {
    const stations = tuning.tuningOrder([
        station(1, '14.2600'), station(2, 14.0761, '2024-01-01'), station(3, null),
        station(4, 14.0759, '2025-01-01'), station(5, 7.076),
    ]);
    assert.deepEqual(ids(stations), [5, 4, 2, 1]);
    assert.deepEqual(tuning.dialMarks(stations), [
        {khz: 7076, count: 1, index: 0}, {khz: 14076, count: 2, index: 1}, {khz: 14260, count: 1, index: 3},
    ]);
    assert.deepEqual(tuning.sharedFrequency(stations, 2), {position: 2, count: 2});
    assert.equal(tuning.sharedFrequency(stations, 3), null);
    assert.equal(tuning.sharedFrequency(stations, -1), null);
});

test('fine turns move by contact, coarse turns by frequency, and both stop at the ends', () => {
    const stations = [7.076, 14.076, 14.076, 14.076, 14.26].map((mhz, id) => station(id, mhz));
    assert.equal(tuning.turnTo(stations, 1, 1), 2);
    assert.equal(tuning.turnTo(stations, 1, 1, true), 4);
    assert.equal(tuning.turnTo(stations, 3, -1, true), 0);
    assert.equal(tuning.turnTo(stations, 3, 9), 4);
    assert.equal(tuning.turnTo(stations, 3, 9, true), 4);
    assert.equal(tuning.turnTo(stations, 3, -Infinity), 0);
    assert.equal(tuning.turnTo(stations, -1, 1), 0, 'from a contact without a frequency');
});

test('dial covers the band and stretches for contacts outside it', () => {
    assert.deepEqual(tuning.dialRange('20M', [{khz: 14076}]), [14000, 14350]);
    assert.deepEqual(tuning.dialRange('20M', [{khz: 14360}]), [14000, 14360]);
    assert.deepEqual(tuning.dialRange('2M', [{khz: 144200}]), [144195, 144205]);
    assert.deepEqual(tuning.dialTicks([14000, 14350]).length, 8);
    assert.deepEqual(tuning.dialRange('20M', []), [14000, 14350]);
    assert.equal(tuning.dialRange('2M', []), null);
});

test('dial shows frequencies for one band, or every band side by side', async () => {
    const RadioDial = await loadComponent('qso-radio/RadioDial.vue', {...filters, ...tuning});
    const stations = [station(1, 7.15), station(2, 14.076), station(3, 14.076)];
    ['40M', '20M', '20M'].forEach((band, index) => { stations[index].properties.band = band; });

    const every = await render(RadioDial, {bands: tuning.dialBands(stations, ['80M', '40M', '20M']), band: '40M', khz: 7150});
    assert.deepEqual([...every.matchAll(/class="([^"]*)radio-dial-band"[^>]*>(\d+)</g)].map(([, state, name]) => state + name), ['is-empty 80', 'is-tuned 40', '20']);
    assert.match(every, /radio-dial-pointer" style="left:50%/, 'the middle of 40M is the middle of three bands');
    assert.equal([...every.matchAll(/radio-dial-mark"/g)].length, 2);
    assert.doesNotMatch(every, /radio-dial-tick/);

    const one = await render(RadioDial, {bands: tuning.dialBands(stations, ['20M']), band: '20M', khz: 14076});
    assert.match(one, />14\.05</);
    assert.doesNotMatch(one, /radio-dial-band/);
    const elsewhere = await render(RadioDial, {bands: tuning.dialBands(stations, ['80M']), band: '20M', khz: 14076});
    assert.doesNotMatch(elsewhere, /radio-dial-pointer|radio-dial-mark"/);
});

test('rotary switch picks the option nearest to a tap', async () => {
    const {methods} = await loadComponent('qso-radio/RadioRotarySwitch.vue', {...filters, ...angles});
    const picked = [];
    const control = {
        ...methods, options: ['All', 'FT4', 'FT8', 'SSB', 'SSTV'], $emit: (_, option) => picked.push(option),
        $refs: {ring: {getBoundingClientRect: () => ({left: 0, top: 0, width: 170, height: 150})}},
    };
    for (const [clientX, clientY] of [[28, 110], [40, 20], [90, -8], [142, 110], [150, 140], [85, 77]]) {
        control.pickNearest({clientX, clientY});
    }
    assert.deepEqual(picked, ['All', 'FT4', 'FT8', 'SSTV', 'SSTV'], 'and nothing for the middle of the knob');
});

test('dial tunes from the keyboard', async () => {
    const {methods} = await loadComponent('qso-radio/RadioDial.vue', {...filters, ...tuning});
    const turns = [];
    const dial = {...methods, $emit: (_, ...turn) => turns.push(turn)};
    for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'Tab', 'Home']) dial.onKeydown({key, preventDefault() {}});
    assert.deepEqual(turns, [[1, false], [-1, false], [1, true], [-Infinity, false]]);
});

test('new results keep the chosen contact, or move both the display and globe to the first', async () => {
    const selected = [];
    const QSOMapComponent = {methods: {
        showContacts(data) { this.contacts = {features: data}; if (!data.some(({properties}) => String(properties.id) === String(this.selectedContactId))) this.selectedContactId = null; },
        selectContact(contact, options) { this.selectedContactId = contacts.contactId(contact); selected.push([contact.properties.id, options.coveredTop]); },
    }};
    const {methods} = await loadComponent('QSORadioComponent.vue', {
        ...contacts, ...tuning, QSOMapComponent, ...filters,
        RETRO_THEME: {}, RadioCompass: {}, RadioCorkboard: {}, RadioCounterBox: {}, RadioDistanceMeter: {}, RadioLogbook: {},
        RadioReadout: {}, RadioRotarySwitch: {}, RadioScreen: {},
    });
    const page = {...methods, hasTuned: false, hasResults: false, selectedContactId: null, tunedContactId: null, settleTimeout: null};
    const [a, b, c] = [station(1, 14.1), station(2, 14.2), station(3, 14.3)];
    page.showContacts([a, b]);
    assert.equal(page.tunedContactId, contacts.contactId(a));
    assert.deepEqual(selected, [], 'the opening view is left alone');
    page.showContacts([b, a]);
    assert.deepEqual(selected.splice(0), [[2, 145]], 'later results move the globe even before tuning');
    page.selectContact(b);
    page.showContacts([a, b, c]);
    assert.equal(page.tunedContactId, contacts.contactId(b));
    page.showContacts([]);
    assert.equal(page.tunedContactId, null);
    page.showContacts([c, a]);
    assert.equal(page.tunedContactId, contacts.contactId(c));
    assert.deepEqual(selected, [[2, 145], [3, 145]]);
});

test('letter tubes spell names, ignoring accents and leaving gaps unlit', async () => {
    const shapes = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(tubeShapes.letterShape);
    assert.equal(new Set(shapes).size, 26);
    assert.ok(shapes.every(Boolean));
    assert.equal(tubeShapes.letterShape('é'), tubeShapes.letterShape('E'));
    assert.equal(tubeShapes.letterShape(' '), '');
    const html = await render(await loadComponent('qso-radio/NixieDisplay.vue', {...motion, ...tubeShapes}), {value: 'United States', letters: true});
    assert.match(html, /sr-only">United States</);
    assert.equal(html.match(/nixie-tube/g).length, 13);
    assert.equal(html.match(/nixie-core/g).length, 12);
});

test('counter box has its own band and mode type switches', async () => {
    const NixieDisplay = await loadComponent('qso-radio/NixieDisplay.vue', {...motion, ...tubeShapes});
    const RadioKeySwitch = await loadComponent('qso-radio/RadioKeySwitch.vue', filters);
    const RadioCounterBox = await loadComponent('qso-radio/RadioCounterBox.vue', {...filters, NixieDisplay, RadioKeySwitch});
    const row = (band, type, total, regions, farthest = null) => ({
        band, mode_type: type, total, regions, farthest, states: 50, parks: 421, days: 153, best_day: 242,
    });
    const breakdown = [
        row('All', 'All', 2499, 96, {distance: 11285, to_country: 'Australia'}),
        row('All', 'Voice', 1551, 50, {distance: 7405, to_country: 'Namibia'}),
        row('All', 'Digital', 947, 80, {distance: 11285, to_country: 'Australia'}),
        row('20M', 'All', 2300, 90), row('80M', 'All', 9, 2), row('80M', 'Digital', 9, 2),
    ];
    const at = (band, type) => render({...RadioCounterBox, data: () => ({...RadioCounterBox.data(), band, type})}, {breakdown});
    const tubes = html => html.match(/class="nixie-(tube|point)/g).join();
    const shows = (html, texts) => texts.forEach(text => assert.ok(html.includes(`>${text}<`), text));

    const initial = await render(RadioCounterBox, {breakdown});
    shows(initial, ['2,499', '96', '11,285', 'Australia', 'Farthest contact', 'US states', '50', '421', '242', '153']);
    assert.deepEqual([...initial.matchAll(/aria-label="(\w+)" aria-pressed/g)].map(match => match[1]), ['All', '80M', '20M', 'All', 'Voice', 'Digital']);
    shows(await at('All', 'Voice'), ['1,551', '50', '7,405', 'Namibia']);
    shows(await at('80M', 'Digital'), ['9', '2']);
    shows(await at('20M', 'Digital'), ['0']);
    // Unused tubes go dark, so no selection changes the width of a display.
    for (const [band, type] of [['All', 'Voice'], ['80M', 'Digital'], ['20M', 'Digital']]) {
        assert.equal(tubes(await at(band, type)), tubes(initial));
    }
    const lit = html => html.match(/nixie-core/g).length;
    assert.equal(lit(await at('80M', 'Digital')), '0,0090,0020,0500,4210,2420,153'.length, 'counts are zero-filled; missing records stay dark');
});

test('static stays on until turned off, even when storage is blocked', () => {
    const stored = {};
    const browser = {localStorage: {getItem: key => stored[key] ?? null, setItem(key, value) { stored[key] = value; }}};
    assert.equal(wantsStatic(browser), true);
    saveWantsStatic(false, browser);
    assert.equal(wantsStatic(browser), false);
    saveWantsStatic(true, browser);
    assert.equal(wantsStatic(browser), true);
    const blocked = {get localStorage() { throw new Error('blocked'); }};
    saveWantsStatic(false, blocked);
    assert.equal(wantsStatic(blocked), true);
});

test('segment display drops what its characters cannot form and keeps unlit segments in line', () => {
    assert.equal(segments.segmentText('Curaçao, São José'), 'Curacao, Sao Jose');
    assert.equal(segments.segmentText('岩手'), '');
    assert.equal(segments.segmentText(null), '');
    assert.match(segments.unlitSegments('22:44 on 14.3'), /^~~:~{8}\.~{2,}$/);
});
