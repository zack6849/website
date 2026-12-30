import {contactId} from './contacts.mjs';
import {selectedPath} from './geometry.mjs';
import {withBadgeZoom} from './density.mjs';
import {createGlobeRotation} from './globeRotation.mjs';
import {createMapLifecycle} from './mapLifecycle.mjs';
import {createSelection} from './selection.mjs';
import {contactFilter, LAYERS, SOURCES} from './style.mjs';

// The radio map as the UI sees it: show these contacts, select this one,
// highlight that one. Everything MapLibre-specific stays behind this.
//
// Callbacks: onReady(), onLoadError() (the map may never become ready),
// onSelect(feature, clickedLngLat) and onDeselect(). The last two only report what
// the user did; the caller answers with select()/deselect().
export function createQsoMap({
    map, root, getQth, modeIcons, theme, createPopup, onReady, onLoadError, onSelect, onDeselect,
}) {
    let selectedId = null;
    let highlightedId = null;

    const rotation = createGlobeRotation({map, root, hasSelection: () => selectedId !== null});
    const selection = createSelection({map, getQth, createPopup});
    const lifecycle = createMapLifecycle({
        map, qth: getQth(), modeIcons, theme, onLoadError, onSelect, onDeselect,
        onReady() {
            rotation.start();
            onReady();
        },
    });

    // Sources and layers do not exist until the map has loaded.
    function setData(source, data) {
        map.getSource(source)?.setData(data);
    }
    function drawPathTo(feature) {
        setData(SOURCES.selectedPath, selectedPath(getQth(), feature));
    }

    function setFilter(layer, filter) {
        if (map.getLayer(layer)) map.setFilter(layer, filter);
    }
    function updateFocus() {
        const focused = contactFilter(selectedId, highlightedId);
        setFilter(LAYERS.focusedBadge, focused);
        setFilter(LAYERS.focusedIcon, focused);
        setFilter(LAYERS.contactHighlight, contactFilter(highlightedId ?? selectedId));
    }

    return {
        setContacts(contacts) {
            setData(SOURCES.contacts, withBadgeZoom(contacts));
            drawPathTo(selectedId === null
                ? null
                : contacts.features.find(feature => contactId(feature) === selectedId));
            updateFocus();
        },
        // options: see createSelection().focus()
        select(feature, options) {
            rotation.pause();
            selectedId = contactId(feature);
            updateFocus();
            drawPathTo(feature);
            selection.focus(feature, options);
        },
        deselect() {
            rotation.pause();
            selectedId = null;
            updateFocus();
            drawPathTo(null);
            selection.clear();
        },
        // Emphasises a hovered contact, or with null, returns to the selected one.
        highlight(id) {
            highlightedId = id;
            updateFocus();
        },
        dispose() {
            rotation.dispose();
            selection.dispose();
            lifecycle.dispose();
        },
    };
}
