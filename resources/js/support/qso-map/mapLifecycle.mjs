import {EMPTY_FEATURE_COLLECTION, qthFeatureCollection} from './geometry.mjs';
import {createMapIcons} from './icons.mjs';
import {globeStyle, INTERACTIVE_LAYERS, mapLayers, SOURCES} from './style.mjs';
import {OUTDOORS_THEME} from './themes.mjs';

// Loads the style, icons, sources and layers, wires pointer events, and tears
// all of it down again. Knows nothing about which contacts are displayed.
export function createMapLifecycle({
    map, qth, modeIcons, theme = OUTDOORS_THEME, onReady, onLoadError, onSelect, onDeselect, onError = console.error,
}) {
    const icons = createMapIcons({map, modeIcons, onError});
    const listeners = [];
    let disposed = false;
    let ready = false;

    function listen(event, callback) {
        map.on(event, callback);
        listeners.push([event, callback]);
    }
    function contactsAt(point) {
        return map.queryRenderedFeatures(point, {layers: INTERACTIVE_LAYERS});
    }
    function setCursor(cursor) {
        map.getCanvas().style.cursor = cursor;
    }
    function addSourcesAndLayers() {
        const initialData = {
            [SOURCES.contacts]: EMPTY_FEATURE_COLLECTION,
            [SOURCES.qth]: qthFeatureCollection(qth),
            [SOURCES.selectedPath]: EMPTY_FEATURE_COLLECTION,
        };
        for (const [id, data] of Object.entries(initialData)) map.addSource(id, {type: 'geojson', data});
        for (const layer of mapLayers(theme)) map.addLayer(layer);
    }
    function listenForPointer() {
        listen('click', event => {
            const features = contactsAt(event.point);
            if (features.length === 0) {
                onDeselect();
                return;
            }
            // The topmost comes first, so a badge or dot wins over a neighbour's glow.
            onSelect(features[0], event.lngLat);
        });
        listen('mousemove', event => setCursor(contactsAt(event.point).length > 0 ? 'pointer' : ''));
        listen('mouseout', () => setCursor(''));
    }

    // Tile and font errors after setup are cosmetic. Before it, they may mean the
    // map never appears, although onReady() can still follow if it recovers.
    function reportError(error) {
        onError(error);
        if (!ready) onLoadError();
    }

    listen('error', event => reportError(event.error ?? event));
    listen('styleimagemissing', event => { icons.register(event.id); });
    listen('load', async () => {
        try {
            await icons.registerAll();
            // The load event can finish its asynchronous icon work after unmount.
            if (disposed) return;
            addSourcesAndLayers();
            listenForPointer();
            ready = true;
            onReady();
        } catch (error) {
            if (!disposed) reportError(error);
        }
    });
    map.setStyle(theme.styleUrl, {
        transformStyle: (previous, next) => globeStyle(previous, theme.recolor(next)),
    });

    return {
        dispose() {
            disposed = true;
            icons.dispose();
            for (const [event, callback] of listeners) map.off(event, callback);
            map.remove();
        },
    };
}
