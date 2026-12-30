import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_BADGE_ZOOM} from '../../../resources/js/support/qso-map/density.mjs';
import {globeStyle, contactFilter, INTERACTIVE_LAYERS, mapLayers, SOURCES} from '../../../resources/js/support/qso-map/style.mjs';
import {CLASSIC_THEME, RETRO_THEME} from '../../../resources/js/support/qso-map/themes.mjs';

test('map layers retain order, recency styling, icons, and transparent globe atmosphere', () => {
    const layers = mapLayers(CLASSIC_THEME);
    assert.deepEqual(layers.map(layer => layer.id), [
        'qso-recency', 'qso-highlight', 'qso-badge', 'qsos',
        'selected-qso-path-casing', 'selected-qso-path',
        'qso-focused-badge', 'qso-focused-icon', 'qth',
    ]);
    assert.deepEqual(layers[0].paint['circle-radius'].at(-1)[2], [
        'interpolate', ['linear'], ['to-number', ['get', 'recency_score'], 0.35], 0, 4, 0.5, 9, 1, 18,
    ]);
    assert.equal(layers[3].layout['icon-allow-overlap'], true);
    assert.equal(layers.at(-1).layout['icon-image'], 'qth-antenna');
    const base = {version: 8, layers: []};
    const style = globeStyle(null, base);
    assert.equal(style.layers, base.layers);
    assert.deepEqual(style.projection, {type: 'globe'});
    assert.equal(style.sky['sky-color'], 'transparent');
    assert.equal(style.sky['atmosphere-blend'], 0.8);
    assert.equal(base.projection, undefined);
});

test('a contact is an icon-free dot below its badge zoom and a badge from there on', () => {
    const [, , input, ...stops] = mapLayers(CLASSIC_THEME).find(({id}) => id === 'qsos').paint['icon-opacity'];
    assert.deepEqual(input, ['zoom']);
    const [zoom, [operator, condition, badge, dot]] = stops.slice(4, 6);
    assert.equal(operator, 'case');
    assert.deepEqual(condition, ['<=', ['to-number', ['get', 'badge_zoom'], 0], zoom]);
    assert.equal(dot, 0);
    assert.equal(badge[0], 'interpolate');
    assert.equal(stops.at(-2), MAX_BADGE_ZOOM);
});

test('the focused contact is always a full-size, opaque badge', () => {
    const layer = id => mapLayers(CLASSIC_THEME).find(candidate => candidate.id === id);
    assert.equal(layer('qso-focused-badge').paint['circle-radius'], 15);
    assert.equal(layer('qso-focused-badge').paint['circle-opacity'], undefined);
    assert.equal(layer('qso-focused-icon').layout['icon-size'], 0.48);
});

test('every layer draws from a declared source and interactive layers all exist', () => {
    const layers = mapLayers(CLASSIC_THEME);
    for (const layer of layers) assert.ok(Object.values(SOURCES).includes(layer.source), layer.id);
    for (const id of INTERACTIVE_LAYERS) assert.ok(layers.some(layer => layer.id === id), id);
});

test('the contact filter matches only the given ids', () => {
    const id = ['to-string', ['get', 'id']];
    assert.deepEqual(contactFilter('7', null), ['in', id, ['literal', ['7']]]);
    assert.deepEqual(contactFilter(null, ''), ['in', id, ['literal', []]]);
});

test('themes change only colors, and the base style is recolored without changing it', () => {
    assert.deepEqual(Object.keys(RETRO_THEME).sort(), Object.keys(CLASSIC_THEME).sort());
    const shape = theme => mapLayers(theme).map(({id, type, layout, paint}) => [id, type, layout, Object.keys(paint ?? {})]);
    assert.deepEqual(shape(RETRO_THEME), shape(CLASSIC_THEME));

    const base = {version: 8, layers: [
        {id: 'land', type: 'background', paint: {'background-color': 'red'}},
        {id: 'water', type: 'fill', source: 'composite', 'source-layer': 'water', paint: {'fill-color': 'red'}},
        {id: 'admin-0-boundary', type: 'line', paint: {'line-color': 'red', 'line-width': 2}},
        {id: 'country-label', type: 'symbol', layout: {'text-size': 9}, paint: {'text-color': 'red'}},
    ]};
    const before = structuredClone(base);
    const {layers} = RETRO_THEME.recolor(base);
    assert.deepEqual(base, before, 'the downloaded style is not mutated');
    assert.deepEqual(layers.map(({id}) => id), ['land', 'water', 'water-coast', 'admin-0-boundary', 'country-label']);
    assert.doesNotMatch(JSON.stringify(layers), /"red"/);
    assert.equal(layers[3].paint['line-width'], 2);
});
