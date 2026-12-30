import test from 'node:test';
import assert from 'node:assert/strict';
import {
    formatDistance, formatRelativeAge, formatDate,
    contactId, contactKey, contactRowId, directionArrowStyle, formatBearingTitle,
} from '../../../resources/js/support/qso-map/contacts.mjs';
import {feature} from './fakes.mjs';

test('distance, relative age, bearings, dates and contact identifiers keep display semantics', () => {
    assert.equal(formatDistance(null), '-');
    assert.equal(formatDistance('', 'NE'), 'NE');
    assert.equal(formatDistance(12.4, 'N', true), '~12 mi N');
    assert.equal(formatDistance('unknown'), 'unknown mi');
    for (const [age, label] of [[null, ''], ['bad', ''], [0, 'today'], [1, '1 day ago'],
        [29, '29 days ago'], [30, '1 month ago'], [60, '2 months ago'], [365, '1 year ago'], [730, '2 years ago']]) {
        assert.equal(formatRelativeAge(age), label);
    }
    assert.equal(formatDate(''), '-');
    assert.equal(formatDate('bad date'), 'bad date');
    assert.deepEqual(directionArrowStyle(90), {transform: 'rotate(90deg)'});
    assert.deepEqual(directionArrowStyle('bad'), {});
    assert.equal(formatBearingTitle({bearing_degrees: 89.9, bearing_cardinal: 'E'}), 'Bearing E (90°)');
    assert.equal(contactId(feature(0)), '0');
    assert.equal(contactRowId(feature(1)), 'qso-row-1');
    assert.equal(contactKey({properties: {qso_date: 'date'}}, 2), 'date-2');
});
