import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_BADGE_ZOOM, withBadgeZoom} from '../../../resources/js/support/qso-map/density.mjs';
import {feature} from './fakes.mjs';

const zooms = coordinates => withBadgeZoom({
    type: 'FeatureCollection', features: coordinates.map((point, id) => feature(id, point)),
}).features.map(({properties}) => properties.badge_zoom);

test('isolated contacts and small groups are badges at every zoom', () => {
    assert.deepEqual(zooms([[10, 50], [-80, 30], [100, 0]]), [0, 0, 0]);
    assert.deepEqual(zooms([[10, 50], [10, 50], [10, 50]]), [0, 0, 0]);
});

test('crowded contacts wait for room, and tighter crowds wait longer', () => {
    const cluster = spacing => [0, 1, 2, 3].map(step => [step * spacing, 0]);
    const [loose] = zooms(cluster(2));
    const [tight] = zooms(cluster(0.5));
    assert.ok(loose > 0);
    // A quarter of the spacing needs two more zoom levels.
    assert.ok(Math.abs(tight - loose - 2) < 0.01);
    // An outsider is unaffected by a crowd elsewhere.
    assert.ok(zooms([...cluster(0.5), [90, 45]]).at(-1) < 1);
});

test('contacts at the same place still become badges eventually', () => {
    assert.deepEqual(zooms(Array(5).fill([10, 50])), Array(5).fill(MAX_BADGE_ZOOM));
});

test('density works across the antimeridian, tolerates bad coordinates and leaves its input alone', () => {
    const wrapped = zooms([[179.9, 0], [-179.9, 0], [179.8, 0], [-179.8, 0]]);
    assert.ok(wrapped.every(zoom => zoom > 4));
    assert.deepEqual(zooms([null, [0, 0]]), [0, 0]);
    const input = {type: 'FeatureCollection', features: [feature(1)]};
    withBadgeZoom(input);
    assert.equal(input.features[0].properties.badge_zoom, undefined);
});
