// The map's look on each version of the page: a Mapbox base style, a recoloring of
// it, and the colors of the layers drawn on top (see mapLayers in style.mjs).
const LAND = '#3b382e';
const LAND_DETAIL = '#444135';
const WATER = '#0c1615';
const COAST = '#4f9e93';
const BORDER = '#5d8f85';
const ROAD = '#57533f';
const LABEL = '#e6d9b4';
const WATER_LABEL = '#5fa79c';
const HALO = '#15140f';

// Charcoal land and unlit-glass water, drawn in the radio display's blue-green.
export const RETRO_THEME = {
    styleUrl: 'mapbox://styles/mapbox/dark-v11',
    recolor: recolorBaseStyle,
    path: '#7fe9dc',
    pathCasing: '#0b0a08',
    highlight: '#7fe9dc',
    badgeStroke: '#1b130a',
    label: '#7fe9dc',
    labelHalo: HALO,
    // It shows the whole logbook rather than the first few hundred contacts.
    denseDots: true,
};

// The same map for the plain version. Its cream outlines keep the darker band colors
// (80M, 12M) visible, and match its label color.
export const CLASSIC_THEME = {...RETRO_THEME, badgeStroke: LABEL, denseDots: false};

function layerColors(layer) {
    const isWater = layer.id.startsWith('water');
    switch (layer.type) {
        case 'background':
            return {'background-color': LAND};
        case 'fill':
            return {'fill-color': isWater ? WATER : LAND_DETAIL};
        case 'line':
            if (isWater) return {'line-color': WATER};
            // The wide backing behind a border line.
            if (layer.id.endsWith('-boundary-bg')) return {'line-color': LAND};
            return {'line-color': layer.id.startsWith('admin') ? BORDER : ROAD};
        case 'symbol':
            return {'text-color': isWater ? WATER_LABEL : LABEL, 'text-halo-color': HALO};
        default:
            return {};
    }
}

function recolorBaseStyle(style) {
    const layers = style.layers.flatMap(layer => {
        const recolored = {...layer, paint: {...layer.paint, ...layerColors(layer)}};
        if (layer.id !== 'water') return [recolored];
        const {id, source, 'source-layer': sourceLayer} = layer;
        return [recolored, {
            id: `${id}-coast`, type: 'line', source, 'source-layer': sourceLayer,
            paint: {'line-color': COAST, 'line-width': 1.1, 'line-opacity': 0.9},
        }];
    });
    return {...style, layers};
}
