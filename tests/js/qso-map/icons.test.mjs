import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';

const directory = new URL('../../../public/img/radio-icons/', import.meta.url);

test('map icons declare a square size and viewBox, so no browser distorts them', async () => {
    const files = (await readdir(directory)).filter(name => name.endsWith('.svg'));
    assert.ok(files.length >= 5);
    for (const name of files) {
        const [tag] = (await readFile(new URL(name, directory), 'utf8')).match(/<svg[^>]*>/);
        const [, width] = tag.match(/ width="(\d+)"/) ?? [];
        const [, height] = tag.match(/ height="(\d+)"/) ?? [];
        const [, viewWidth, viewHeight] = tag.match(/ viewBox="\S+ \S+ (\S+) (\S+)"/) ?? [];
        assert.ok(width && width === height, `${name} needs a square width and height`);
        assert.ok(viewWidth && viewWidth === viewHeight, `${name} needs a square viewBox`);
    }
});
