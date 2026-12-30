// Which version of the radio page to show: the radio, or the plain cards.
export const RETRO = 'retro';
export const CLASSIC = 'classic';

const STORAGE_KEY = 'radio-page-view';
const URL_PARAMETER = 'view';

function isView(value) {
    return value === RETRO || value === CLASSIC;
}

// ?view= in a shared link wins over the visitor's last choice, without replacing it.
export function initialView(browser = window) {
    const linked = new URL(browser.location.href).searchParams.get(URL_PARAMETER);
    if (isView(linked)) return linked;
    try {
        const saved = browser.localStorage.getItem(STORAGE_KEY);
        return isView(saved) ? saved : RETRO;
    } catch {
        // Storage can be blocked; the choice then lasts until the page is reloaded.
        return RETRO;
    }
}

export function saveView(view, browser = window) {
    try {
        browser.localStorage.setItem(STORAGE_KEY, view);
    } catch {
        // See initialView().
    }
    // Otherwise a reload would go back to the linked version.
    const url = new URL(browser.location.href);
    if (!url.searchParams.has(URL_PARAMETER)) return;
    url.searchParams.delete(URL_PARAMETER);
    browser.history.replaceState(browser.history.state, '', url);
}
