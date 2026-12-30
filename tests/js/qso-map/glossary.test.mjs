import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLOSSARY, termHtml} from '../../../resources/js/support/qso-map/glossary.mjs';
import {buildPopupDescription} from '../../../resources/js/support/qso-map/popup.mjs';

test('known terms are explained and unknown ones are left as text', () => {
    assert.match(termHtml('grid', 'Grid'), /<button type="button" [^>]*data-term="grid">Grid<\/button>/);
    assert.equal(termHtml('psk31', 'PSK31'), 'PSK31');
    assert.equal(termHtml('constructor', 'constructor'), 'constructor');
});

test('every term marked up on the page has an explanation', async () => {
    const popup = buildPopupDescription({
        mode: 'SSB', mode_label: 'Voice', band: '20M', category: 'POTA', park_reference: 'US-1',
        rst_received: '59', to_grid: 'FN31',
    });
    const table = await readFile(new URL('../../../resources/js/components/qso-map/QSOContactTable.vue', import.meta.url), 'utf8');
    const terms = [...`${popup}${table}`.matchAll(/data-term="(\w+)"/g)].map(match => match[1]);
    assert.deepEqual([...new Set(terms)].sort(), ['band', 'grid', 'mode', 'pota', 'qso', 'rst', 'ssb']);
    assert.ok(terms.every(term => GLOSSARY[term]));
});
