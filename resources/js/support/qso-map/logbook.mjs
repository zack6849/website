// The whole logbook, loaded once and then searched, filtered and sorted in the browser.
import {ALL} from './filters.mjs';

// Newest first; see LogbookGeoJsonService::allContacts().
export const LOGBOOK_URL = '/api/radio/qsos';

// As LogbookGeoJsonService searches for the plain page.
const SEARCHED = [
    'band', 'mode', 'frequency', 'to_grid', 'to_city', 'to_state', 'to_county', 'distance', 'comments',
    'category', 'to_callsign', 'to_country', 'park_name', 'park_reference', 'park_location',
];

// Ignores case and accents.
function plain(value) {
    return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// Contacts without a distance go last either way. Ties stay newest first.
function byDistance(direction) {
    return ({properties: a}, {properties: b}) => {
        const unknown = Number(a.distance === null) - Number(b.distance === null);
        return unknown || direction * (a.distance - b.distance);
    };
}

const SORTS = {
    newest: contacts => contacts,
    oldest: contacts => contacts.reverse(),
    distance_desc: contacts => contacts.sort(byDistance(-1)),
    distance_asc: contacts => contacts.sort(byDistance(1)),
};

// Here mode is a type of mode, as on the scoreboard: Voice rather than SSB.
export function matchingContacts(logbook, {search, band, mode, sort}) {
    const sought = plain(search);
    const matches = logbook.filter(({properties}) => (
        (band === ALL || properties.band === band)
        && (mode === ALL || properties.mode_label === mode)
        && (sought === '' || SEARCHED.some(field => plain(properties[field]).includes(sought)))
    ));
    return (SORTS[sort] ?? SORTS.newest)(matches);
}
