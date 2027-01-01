export const QTH_ICON = 'qth-antenna';
export const FALLBACK_MODE_ICON = 'mode-other';

// Accept a map without an icon after this long; a late image is still added.
const LOAD_TIMEOUT_MS = 1000;

// Icons must declare a square width and height: Firefox squashes an SVG that
// has only a viewBox when MapLibre draws it to a canvas.
export function iconUrl(name) {
    return `/img/radio-icons/${name}.svg`;
}

export function createMapIcons({
    map, modeIcons = [],
    createImage = () => new Image(128, 128),
    setTimer = (callback, delay) => window.setTimeout(callback, delay),
    clearTimer = timer => window.clearTimeout(timer),
    onError = error => console.error(error),
}) {
    const names = new Set([...modeIcons, FALLBACK_MODE_ICON, QTH_ICON]);
    const pending = new Map();
    let disposed = false;

    function register(name) {
        if (disposed || !names.has(name) || map.hasImage(name)) return Promise.resolve();
        if (pending.has(name)) return pending.get(name).promise;
        const image = createImage();
        let resolve;
        const promise = new Promise(done => { resolve = done; });
        let timer;
        const finish = () => {
            clearTimer(timer);
            image.onload = null;
            image.onerror = null;
            pending.delete(name);
            resolve();
        };
        pending.set(name, {promise, finish});
        // Resolving here only unblocks map setup: the image handlers stay
        // attached until the image settles or the map is disposed.
        timer = setTimer(resolve, LOAD_TIMEOUT_MS);
        image.onload = () => {
            try {
                if (!disposed && !map.hasImage(name)) map.addImage(name, image, {pixelRatio: 2});
            } catch (error) {
                onError(error);
            } finally {
                finish();
            }
        };
        image.onerror = error => { onError(error); finish(); };
        image.src = iconUrl(name);
        return promise;
    }
    return {
        register,
        registerAll: () => Promise.all([...names].map(register)),
        dispose() {
            disposed = true;
            for (const {finish} of pending.values()) finish();
        },
    };
}
