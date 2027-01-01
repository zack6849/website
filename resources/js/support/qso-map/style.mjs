import {MAX_BADGE_ZOOM} from './density.mjs';
import {FALLBACK_MODE_ICON, QTH_ICON} from './icons.mjs';

// GeoJSON sources whose data the map updates.
export const SOURCES = {
    contacts: 'qsos',
    qth: 'qth',
    selectedPath: 'selected-qso-path',
};

export const LAYERS = {
    selectedPathCasing: 'selected-qso-path-casing',
    selectedPath: 'selected-qso-path',
    contactRecency: 'qso-recency',
    contactHighlight: 'qso-highlight',
    contactBadge: 'qso-badge',
    contactIcon: 'qsos',
    focusedBadge: 'qso-focused-badge',
    focusedIcon: 'qso-focused-icon',
    qth: 'qth',
};

// Layers that respond to clicks and hovering.
export const INTERACTIVE_LAYERS = [
    LAYERS.focusedIcon, LAYERS.focusedBadge, LAYERS.contactIcon,
    LAYERS.contactBadge, LAYERS.contactHighlight, LAYERS.contactRecency,
];

const FALLBACK_BAND_COLOR = '#64748b';

// Matches contacts with any of these ids; null and '' never match.
export function contactFilter(...ids) {
    return ['in', ['to-string', ['get', 'id']], ['literal', ids.filter(Boolean)]];
}

export function globeStyle(_previousStyle, nextStyle) {
    return {
        ...nextStyle,
        projection: {type: 'globe'},
        sky: {
            'sky-color': 'transparent',
            'horizon-color': 'transparent',
            'fog-color': 'transparent',
            'fog-ground-blend': 0,
            'horizon-fog-blend': 0,
            'atmosphere-blend': 0.8,
        },
    };
}

// Interpolates a paint value from oldest (0) to newest (1) contact.
function recency(...stops) {
    return ['interpolate', ['linear'], ['to-number', ['get', 'recency_score'], 0.35], ...stops];
}

// Contacts are dots while crowded and badges with mode icons once they have
// room: see density.mjs. MapLibre evaluates these at whole zooms and blends
// between them, so contacts grow smoothly. A dot can be a function of the zoom.
function dotOrBadge(dot, badge) {
    const dotAt = zoom => (typeof dot === 'function' ? dot(zoom) : dot);
    const stops = Array.from({length: MAX_BADGE_ZOOM + 1}, (_, zoom) => [
        zoom, ['case', ['<=', ['to-number', ['get', 'badge_zoom'], 0], zoom], badge, dotAt(zoom)],
    ]);
    return ['interpolate', ['linear'], ['zoom'], ...stops.flat()];
}

// Draws newer contacts over older ones.
const NEWEST_ON_TOP = ['to-number', ['get', 'recency_score'], 0];

function bandColor() {
    return ['to-color', ['get', 'band_color'], FALLBACK_BAND_COLOR];
}

function modeIcon() {
    return ['coalesce', ['image', ['get', 'mode_icon']], ['image', FALLBACK_MODE_ICON]];
}

// With the whole logbook on the map, dots start small and faint, so that crowds show
// as density, and grow on zooming in.
const DOTS = {
    radius: recency(0, 5, 1, 7.5), opacity: recency(0, 0.75, 0.5, 1), stroke: 1,
};
const DENSE_DOTS = {
    radius: zoom => recency(0, 1.6 + zoom * 0.5, 1, 2.6 + zoom * 0.7),
    opacity: zoom => recency(0, Math.min(1, 0.4 + zoom * 0.08), 1, Math.min(1, 0.7 + zoom * 0.05)),
    stroke: zoom => Math.min(1, zoom * 0.15),
};

// Listed bottom to top: later layers draw over earlier ones.
export function mapLayers(theme) {
    const dots = theme.denseDots ? DENSE_DOTS : DOTS;
    return [
        {
            id: LAYERS.contactRecency, type: 'circle', source: SOURCES.contacts,
            paint: {
                // Invisible around dots, where it only makes them easier to tap.
                'circle-radius': dotOrBadge(10, recency(0, 4, 0.5, 9, 1, 18)),
                'circle-color': bandColor(),
                'circle-opacity': dotOrBadge(0, recency(0, 0.08, 0.5, 0.18, 1, 0.4)),
                'circle-blur': recency(0, 0.9, 1, 1.35),
                'circle-stroke-color': bandColor(),
                'circle-stroke-opacity': dotOrBadge(0, recency(0, 0, 1, 0.55)),
                'circle-stroke-width': recency(0, 0, 1, 1.5),
            },
        },
        {
            id: LAYERS.contactHighlight, type: 'circle', source: SOURCES.contacts, filter: contactFilter(),
            paint: {
                'circle-radius': 24, 'circle-color': theme.highlight, 'circle-opacity': 0.18,
                'circle-stroke-color': theme.highlight, 'circle-stroke-opacity': 0.65,
                'circle-stroke-width': 2,
            },
        },
        {
            id: LAYERS.contactBadge, type: 'circle', source: SOURCES.contacts,
            layout: {'circle-sort-key': NEWEST_ON_TOP},
            paint: {
                'circle-radius': dotOrBadge(dots.radius, recency(0, 10, 0.6, 12, 1, 15)),
                'circle-color': bandColor(),
                'circle-opacity': dotOrBadge(dots.opacity, recency(0, 0.55, 0.5, 0.8, 1, 1)),
                'circle-stroke-color': theme.badgeStroke, 'circle-stroke-width': dotOrBadge(dots.stroke, 1.5),
                'circle-stroke-opacity': dotOrBadge(0.8, recency(0, 0.55, 0.5, 0.8, 1, 1)),
            },
        },
        {
            id: LAYERS.contactIcon, type: 'symbol', source: SOURCES.contacts,
            layout: {
                'icon-image': modeIcon(),
                'icon-size': dotOrBadge(0.12, recency(0, 0.3, 0.6, 0.38, 1, 0.48)),
                'icon-allow-overlap': true,
                'symbol-sort-key': NEWEST_ON_TOP,
            },
            paint: {'icon-opacity': dotOrBadge(0, recency(0, 0.35, 0.5, 0.7, 1, 1))},
        },
        // Over the crowd, which would otherwise bury it, but under the contact it leads to.
        {
            id: LAYERS.selectedPathCasing, type: 'line', source: SOURCES.selectedPath,
            paint: {'line-color': theme.pathCasing, 'line-width': 8, 'line-opacity': 0.88},
        },
        {
            id: LAYERS.selectedPath, type: 'line', source: SOURCES.selectedPath,
            paint: {
                'line-color': theme.path, 'line-width': 4, 'line-opacity': 0.9,
                'line-dasharray': [1.5, 1],
            },
        },
        // The selected and hovered contacts stay full size above any crowd.
        {
            id: LAYERS.focusedBadge, type: 'circle', source: SOURCES.contacts, filter: contactFilter(),
            paint: {
                'circle-radius': 15, 'circle-color': bandColor(),
                'circle-stroke-color': theme.badgeStroke, 'circle-stroke-width': 2,
            },
        },
        {
            id: LAYERS.focusedIcon, type: 'symbol', source: SOURCES.contacts, filter: contactFilter(),
            layout: {'icon-image': modeIcon(), 'icon-size': 0.48, 'icon-allow-overlap': true},
        },
        {
            id: LAYERS.qth, type: 'symbol', source: SOURCES.qth,
            layout: {
                'icon-image': QTH_ICON, 'icon-size': 0.4, 'icon-allow-overlap': true,
                'text-field': ['get', 'label'],
                'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
                'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.45],
                'text-allow-overlap': true,
            },
            paint: {'text-color': theme.label, 'text-halo-color': theme.labelHalo, 'text-halo-width': 1.25},
        },
    ];
}
