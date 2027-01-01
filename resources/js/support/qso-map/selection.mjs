import {
    angularDistance, generateArcCoordinates, isCoordinatePair, pathBounds, popupCoordinates, qthCoordinates,
} from './geometry.mjs';
import {buildPopupDescription} from './popup.mjs';

// Without a home position there is no path either.
const NO_PATH_MIN_ZOOM = 5;
const CLOSE_UP_ZOOM = 5.75;
// The map credits sit along the bottom.
const PATH_PADDING = {top: 48, right: 48, bottom: 72, left: 48};
// Beyond this the globe cannot show both ends, so look towards the contact with
// the path leading back over the horizon.
const MAX_FRAMED_DEGREES = 120;
const LONG_PATH_ZOOM = 2;
const LONG_PATH_CENTER = 0.75;

// Frame the path, then open the popup.
// Each *_AT_MS is measured from the start of the selection.
const PATH_FLIGHT_DURATION_MS = 850;
const PATH_POPUP_AT_MS = 875;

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
    function flyWithoutPath(feature, coordinates) {
        map.flyTo({center: coordinates, zoom: Math.max(map.getZoom(), NO_PATH_MIN_ZOOM), essential: true});
        openPopup(feature, coordinates);
    }
    function flyHome(feature, coordinates) {
        animating = true;
        map.flyTo({
            center: coordinates, zoom: Math.max(map.getZoom(), CLOSE_UP_ZOOM),
            duration: HOME_FLIGHT_DURATION_MS, essential: true,
        });
        queue(() => openPopup(feature, coordinates), HOME_POPUP_AT_MS);
    }
    function framePath(feature, home, coordinates, coveredTop) {
        animating = true;
        if (angularDistance(home, coordinates) > MAX_FRAMED_DEGREES) {
            const path = generateArcCoordinates(home, coordinates);
            map.flyTo({
                center: path[Math.round((path.length - 1) * LONG_PATH_CENTER)], zoom: LONG_PATH_ZOOM,
                offset: [0, coveredTop / 2],
                duration: PATH_FLIGHT_DURATION_MS, essential: true,
            });
        } else {
            map.fitBounds(pathBounds(home, coordinates), {
                padding: {...PATH_PADDING, top: PATH_PADDING.top + coveredTop}, maxZoom: CLOSE_UP_ZOOM,
                duration: PATH_FLIGHT_DURATION_MS, essential: true,
            });
        }
        queue(() => openPopup(feature, coordinates), PATH_POPUP_AT_MS);
    }
    return {
        clear,
        // Moves the camera to show the whole path from the QTH and opens the popup.
        // coveredTop: pixels hidden along the top of the map.
        // popupLngLat: clicked position, to open on the visible world copy.
        focus(feature, {coveredTop = 0, popupLngLat = null} = {}) {
            if (disposed) return;
            // Even an invalid replacement must cancel the previous selection.
            clear();
            if (!isCoordinatePair(feature?.geometry?.coordinates)) return;
            const coordinates = popupCoordinates(feature, popupLngLat);
            const home = qthCoordinates(getQth());
            if (home === null) {
                flyWithoutPath(feature, coordinates);
            } else if (home[0] === Number(coordinates[0]) && home[1] === Number(coordinates[1])) {
                flyHome(feature, coordinates);
            } else {
                framePath(feature, home, coordinates, coveredTop);
            }
        },
        dispose() {
            disposed = true;
            clear();
        },
    };
}
