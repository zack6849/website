import {
    angularDistance, generateArcCoordinates, isCoordinatePair, pathBounds, popupCoordinates, qthCoordinates, selectionBounds,
} from './geometry.mjs';
import {buildPopupDescription} from './popup.mjs';

const FLY_MIN_ZOOM = 5;
const CLOSE_UP_MIN_ZOOM = 5.75;
const OVERVIEW_MAX_ZOOM = 4.75;
const OVERVIEW_PADDING = 96;
// The map credits sit along the bottom.
const PATH_PADDING = {top: 48, right: 48, bottom: 72, left: 48};
// Beyond this the globe cannot show both ends, so look towards the contact with
// the path leading back over the horizon.
const MAX_FRAMED_DEGREES = 120;
const LONG_PATH_ZOOM = 2;
const LONG_PATH_CENTER = 0.75;

// Animated selection: frame the QTH and contact, ease in, then open the popup.
// Each *_AT_MS is measured from the start of the selection.
const OVERVIEW_DURATION_MS = 850;
const CLOSE_UP_AT_MS = 875;
const CLOSE_UP_DURATION_MS = 700;
const POPUP_AT_MS = 1525;

// A contact at the QTH has no path to frame, so go straight to it.
const HOME_FLIGHT_DURATION_MS = 650;
const HOME_POPUP_AT_MS = 675;

export function createSelection({
    map, getQth, createPopup,
    setTimer = (callback, delay) => window.setTimeout(callback, delay),
    clearTimer = timer => window.clearTimeout(timer),
}) {
    const timers = new Set();
    let generation = 0;
    let popup = null;
    let disposed = false;
    let animating = false;

    function clear() {
        generation += 1;
        for (const timer of timers) clearTimer(timer);
        timers.clear();
        if (animating) map.stop();
        animating = false;
        popup?.remove();
        popup = null;
    }
    function queue(callback, delay) {
        const current = generation;
        const timer = setTimer(() => {
            timers.delete(timer);
            if (!disposed && current === generation) callback();
        }, delay);
        timers.add(timer);
    }
    function openPopup(feature, coordinates) {
        if (disposed) return;
        animating = false;
        popup?.remove();
        popup = createPopup()
            .setLngLat(coordinates)
            .setHTML(buildPopupDescription(feature.properties))
            .addTo(map);
    }
    function closeUpZoom() {
        return Math.max(map.getZoom(), CLOSE_UP_MIN_ZOOM);
    }
    function showImmediately(feature, coordinates, fly) {
        if (fly) {
            map.flyTo({center: coordinates, zoom: Math.max(map.getZoom(), FLY_MIN_ZOOM), essential: true});
        }
        openPopup(feature, coordinates);
    }
    function animateToHome(feature, coordinates) {
        animating = true;
        map.flyTo({
            center: coordinates, zoom: closeUpZoom(),
            duration: HOME_FLIGHT_DURATION_MS, essential: true,
        });
        queue(() => openPopup(feature, coordinates), HOME_POPUP_AT_MS);
    }
    function animateFromHome(feature, home, coordinates) {
        animating = true;
        map.fitBounds(selectionBounds(home, coordinates), {
            padding: {
                top: OVERVIEW_PADDING, right: OVERVIEW_PADDING,
                bottom: OVERVIEW_PADDING, left: OVERVIEW_PADDING,
            },
            maxZoom: OVERVIEW_MAX_ZOOM, duration: OVERVIEW_DURATION_MS, essential: true,
        });
        queue(() => map.easeTo({
            center: coordinates, zoom: closeUpZoom(),
            duration: CLOSE_UP_DURATION_MS, essential: true,
        }), CLOSE_UP_AT_MS);
        queue(() => openPopup(feature, coordinates), POPUP_AT_MS);
    }
    function framePath(feature, home, coordinates, coveredTop) {
        animating = true;
        if (angularDistance(home, coordinates) > MAX_FRAMED_DEGREES) {
            const path = generateArcCoordinates(home, coordinates);
            map.flyTo({
                center: path[Math.round((path.length - 1) * LONG_PATH_CENTER)], zoom: LONG_PATH_ZOOM,
                offset: [0, coveredTop / 2],
                duration: OVERVIEW_DURATION_MS, essential: true,
            });
        } else {
            map.fitBounds(pathBounds(home, coordinates), {
                padding: {...PATH_PADDING, top: PATH_PADDING.top + coveredTop}, maxZoom: CLOSE_UP_MIN_ZOOM,
                duration: OVERVIEW_DURATION_MS, essential: true,
            });
        }
        queue(() => openPopup(feature, coordinates), CLOSE_UP_AT_MS);
    }
    return {
        clear,
        // options.animate: fly via an overview of the QTH and contact.
        // options.fly: when not animating, still move the camera to the contact.
        // options.framePath: when animating, end with both the QTH and contact in view
        // instead of close up.
        // options.coveredTop: with framePath, pixels hidden along the top of the map.
        // options.popupLngLat: clicked position, to open on the visible world copy.
        focus(feature, options = {}) {
            if (disposed) return;
            // Even a non-animated/invalid replacement must cancel the previous selection.
            clear();
            if (!isCoordinatePair(feature?.geometry?.coordinates)) return;
            const coordinates = popupCoordinates(feature, options.popupLngLat);
            const home = qthCoordinates(getQth());
            if (!options.animate || home === null) {
                showImmediately(feature, coordinates, options.fly);
            } else if (home[0] === Number(coordinates[0]) && home[1] === Number(coordinates[1])) {
                animateToHome(feature, coordinates);
            } else if (options.framePath) {
                framePath(feature, home, coordinates, options.coveredTop ?? 0);
            } else {
                animateFromHome(feature, home, coordinates);
            }
        },
        dispose() {
            disposed = true;
            clear();
        },
    };
}
