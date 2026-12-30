import test from 'node:test';
import assert from 'node:assert/strict';
import {contactsUrl, DEFAULT_FILTERS, sortLabel} from '../../../resources/js/support/qso-map/filters.mjs';

test('filters map to an encoded contacts URL', () => {
    assert.equal(contactsUrl(DEFAULT_FILTERS), '/api/radio/qsos/band/All/mode/All?limit=200&sort=newest');
    assert.equal(
        contactsUrl({search: 'K1 A&B', band: '20M', mode: 'SSB / PHONE', sort: 'distance_desc'}),
        '/api/radio/qsos/band/20M/mode/SSB%20%2F%20PHONE?limit=200&search=K1+A%26B&sort=distance_desc',
    );
});

test('sort labels fall back to newest', () => {
    assert.equal(sortLabel('distance_desc'), 'Longest distance (DX)');
    assert.equal(sortLabel('unknown'), 'Newest');
});
