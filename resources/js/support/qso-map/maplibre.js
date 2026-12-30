import {AttributionControl, Map, Popup, setWorkerUrl} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {isMapboxURL, transformMapboxUrl} from 'maplibregl-mapbox-request-transformer';

// The only module that imports MapLibre, so everything else in this directory
// can be tested without WebGL, a DOM or a bundler.
setWorkerUrl(maplibreWorkerUrl);

export function createMap({container, config, mapboxKey}) {
    const map = new Map({
        container,
        center: [config.lng, config.lat],
        zoom: config.zoom,
        attributionControl: false,
        transformRequest: (url, resourceType) => isMapboxURL(url)
            ? transformMapboxUrl(url, resourceType, mapboxKey)
            : {url},
    });
    addCollapsedCredits(map);
    return map;
}

// MapLibre opens its compact credits at first and has no option not to. Once
// closed they stay closed until someone presses the button.
function addCollapsedCredits(map) {
    map.addControl(new AttributionControl({compact: true}));
    const credits = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
    credits.classList.remove('maplibregl-compact-show');
    credits.removeAttribute('open');
}

export function createPopup() {
    // Taking focus would lose a keyboard user's place in the contacts table.
    return new Popup({closeOnClick: false, focusAfterOpen: false});
}
