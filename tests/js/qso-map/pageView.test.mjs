import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSIC, initialView, RETRO, saveView} from '../../../resources/js/support/qso-map/pageView.mjs';

function browser(href = 'https://example.test/radio', saved = null) {
    const storage = {value: saved, getItem() { return this.value; }, setItem(key, value) { this.value = value; }};
    const location = {href};
    return {location, localStorage: storage, history: {state: null, replaceState(state, title, url) { location.href = String(url); }}};
}

test('the radio is the default, and the last choice is remembered', () => {
    const page = browser();
    assert.equal(initialView(page), RETRO);
    saveView(CLASSIC, page);
    assert.equal(initialView(page), CLASSIC);
    assert.equal(initialView(browser(undefined, 'nonsense')), RETRO);
});

test('a link chooses the version until the visitor switches', () => {
    const page = browser('https://example.test/radio?view=classic&a=1', RETRO);
    assert.equal(initialView(page), CLASSIC);
    assert.equal(page.localStorage.value, RETRO);
    saveView(RETRO, page);
    assert.equal(page.location.href, 'https://example.test/radio?a=1');
    assert.equal(initialView(page), RETRO);
    assert.equal(initialView(browser('https://example.test/radio?view=nonsense')), RETRO);
});

test('blocked storage falls back to the radio', () => {
    const page = browser();
    Object.defineProperty(page, 'localStorage', {get() { throw new Error('blocked'); }});
    assert.equal(initialView(page), RETRO);
    assert.doesNotThrow(() => saveView(CLASSIC, page));
});
