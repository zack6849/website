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

// The distance in degrees from each point to its CROWD_SIZE-th nearest neighbour, or
// Infinity. Points are walked outwards by latitude: two are never closer than their
// latitudes, so the search can stop early instead of comparing every pair.
function crowdDistances(points) {
    const sorted = [...points].sort((a, b) => a.latitude - b.latitude);
    const distances = new Map();
    sorted.forEach((point, position) => {
        const nearest = Array(CROWD_SIZE).fill(Infinity);
        let below = position - 1;
        let above = position + 1;
        for (;;) {
            const gapBelow = below >= 0 ? point.latitude - sorted[below].latitude : Infinity;
            const gapAbove = above < sorted.length ? sorted[above].latitude - point.latitude : Infinity;
            if (Math.min(gapBelow, gapAbove) >= nearest.at(-1)) break;
            const other = sorted[gapBelow <= gapAbove ? below-- : above++];
            const degrees = degreesBetween(point.vector, other.vector);
            if (degrees < nearest.at(-1)) {
                nearest[CROWD_SIZE - 1] = degrees;
                nearest.sort((a, b) => a - b);
            }
        }
        distances.set(point.index, nearest.at(-1));
    });
    return distances;
}

// Adds a badge_zoom property to each contact: the zoom from which it has room
// to be drawn as a badge instead of a dot.
export function withBadgeZoom(contacts) {
    const points = contacts.features.flatMap(({geometry}, index) => (
        isCoordinatePair(geometry?.coordinates)
            ? [{index, latitude: Number(geometry.coordinates[1]), vector: toUnitVector(geometry.coordinates)}]
            : []
    ));
    const distances = crowdDistances(points);
    return {
        ...contacts,
        features: contacts.features.map((feature, index) => ({
            ...feature,
            properties: {...feature.properties, badge_zoom: zoomToSeparate(distances.get(index) ?? Infinity)},
        })),
    };
}
