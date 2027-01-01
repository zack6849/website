// Whether the visitor wants static on the radio's screen. On until they turn it off.
const STORAGE_KEY = 'radio-static';
const OFF = 'off';

export function wantsStatic(browser = window) {
    try {
        return browser.localStorage.getItem(STORAGE_KEY) !== OFF;
    } catch {
        // Storage can be blocked; the choice then lasts until the page is reloaded.
        return true;
    }
}

export function saveWantsStatic(isOn, browser = window) {
    try {
        browser.localStorage.setItem(STORAGE_KEY, isOn ? 'on' : OFF);
    } catch {
        // See wantsStatic().
    }
}
