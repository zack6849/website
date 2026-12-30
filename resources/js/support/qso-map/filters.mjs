// Logbook filter state and how it maps to the contacts API. To add a filter:
// give it a default here, send it in contactsUrl(), and add its control to both
// versions of the page (QSOMapFilters.vue, and the radio's switches or logbook).
export const ALL = 'All';
export const CONTACT_LIMIT = 200;

export const DEFAULT_FILTERS = Object.freeze({
    search: '',
    band: ALL,
    mode: ALL,
    sort: 'newest',
});

// Values must match LogbookGeoJsonService::SORTS.
export const SORT_OPTIONS = [
    {value: 'newest', label: 'Newest'},
    {value: 'oldest', label: 'Oldest'},
    {value: 'distance_desc', label: 'Longest distance (DX)'},
    {value: 'distance_asc', label: 'Shortest distance'},
];

// Longest first, as on a real band switch.
export function byWavelength(bands) {
    return [...bands].sort((a, b) => parseFloat(b) - parseFloat(a));
}

// "20M" as printed on the radio's switches and dial: "20". Other names are unchanged.
export function bandNumber(band) {
    return band.replace(/^(\d+)M$/, '$1');
}

export function sortLabel(sort) {
    return SORT_OPTIONS.find(option => option.value === sort)?.label ?? 'Newest';
}

export function contactsUrl({search, band, mode, sort}) {
    const params = new URLSearchParams({limit: String(CONTACT_LIMIT)});
    if (search !== '') params.set('search', search);
    params.set('sort', sort);
    return `/api/radio/qsos/band/${encodeURIComponent(band)}/mode/${encodeURIComponent(mode)}?${params}`;
}
