import assert from 'node:assert/strict';
import test from 'node:test';
import { isLargeEnough, masonryColumns, photoCaption, photoSrcset } from '../../../resources/js/support/photos.mjs';

test('portrait and landscape photos both qualify, small or unsized ones do not', () => {
    assert.equal(isLargeEnough({ width_l: 1024, height_l: 683 }), true);
    assert.equal(isLargeEnough({ width_l: '770', height_l: '1024' }), true);
    assert.equal(isLargeEnough({ width_l: 800, height_l: 600 }), false);
    assert.equal(isLargeEnough({}), false);
});

test('camera filenames are not used as captions', () => {
    assert.equal(photoCaption('DSC06299'), '');
    assert.equal(photoCaption('LRM_EXPORT_123_456'), '');
    assert.equal(photoCaption(' Small Crab '), 'Small Crab');
    assert.equal(photoCaption(), '');
});

test('srcset only lists the sizes Flickr returned', () => {
    assert.equal(photoSrcset({ url_m: 'm.jpg', width_m: 500, url_c: 'c.jpg', width_c: 800 }), 'm.jpg 500w, c.jpg 800w');
    assert.equal(photoSrcset({}), '');
});

test('photos go to the shortest column', () => {
    const tall = { id: 1, width_m: 100, height_m: 300 };
    const wide = [2, 3, 4].map((id) => ({ id, width_m: 100, height_m: 50 }));

    assert.deepEqual(
        masonryColumns([tall, ...wide], 2).map((column) => column.map(({ id }) => id)),
        [[1], [2, 3, 4]],
    );
});

test('every photo lands in exactly one column', () => {
    const photos = Array.from({ length: 60 }, (_, id) => ({ id, width_m: 500, height_m: 200 + ((id * 137) % 600) }));
    const ids = masonryColumns(photos, 4).flat().map(({ id }) => id).sort((a, b) => a - b);

    assert.deepEqual(ids, photos.map(({ id }) => id));
});
