import {isCoordinatePair} from './geometry.mjs';

// A contact is crowded while this many others sit within a badge's width of it.
const CROWD_SIZE = 3;
const BADGE_WIDTH_PX = 24;
const TILE_SIZE_PX = 512;

// By this zoom every contact is a badge, even several at the same place.
export const MAX_BADGE_ZOOM = 7;

function toUnitVector([lng, lat]) {
    const longitude = Number(lng) * Math.PI / 180;
    const latitude = Number(lat) * Math.PI / 180;
    return [
        Math.cos(latitude) * Math.cos(longitude),
        Math.cos(latitude) * Math.sin(longitude),
        Math.sin(latitude),
    ];
}

function degreesBetween(a, b) {
    const chord = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return 2 * Math.asin(Math.min(1, chord / 2)) * 180 / Math.PI;
}

// The zoom at which this many degrees span a badge's width on screen.
function zoomToSeparate(degrees) {
    if (degrees === 0) return MAX_BADGE_ZOOM;
    const zoom = Math.log2(BADGE_WIDTH_PX * 360 / (TILE_SIZE_PX * degrees));
    return Math.min(MAX_BADGE_ZOOM, Math.max(0, zoom));
}

// Adds a badge_zoom property to each contact: the zoom from which it has room
// to be drawn as a badge instead of a dot.
export function withBadgeZoom(contacts) {
    const vectors = contacts.features.map(({geometry}) => (
        isCoordinatePair(geometry?.coordinates) ? toUnitVector(geometry.coordinates) : null
    ));
    const badgeZoom = index => {
        if (vectors[index] === null) return 0;
        const distances = vectors
            .filter((vector, other) => vector !== null && other !== index)
            .map(vector => degreesBetween(vectors[index], vector))
            .sort((a, b) => a - b);
        return distances.length < CROWD_SIZE ? 0 : zoomToSeparate(distances[CROWD_SIZE - 1]);
    };
    return {
        ...contacts,
        features: contacts.features.map((feature, index) => ({
            ...feature,
            properties: {...feature.properties, badge_zoom: badgeZoom(index)},
        })),
    };
}
