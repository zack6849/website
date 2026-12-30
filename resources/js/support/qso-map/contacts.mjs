// Identity and display formatting for a single logbook contact (a GeoJSON feature).
const DISTANCE_FORMATTER = new Intl.NumberFormat(undefined, {maximumFractionDigits: 0});

export function contactId(feature) {
    return String(feature?.properties?.id ?? '');
}

export function contactKey(feature, index) {
    return contactId(feature) || `${feature?.properties?.qso_date ?? 'contact'}-${index}`;
}

export function contactRowId(feature) {
    return `qso-row-${contactId(feature)}`;
}

// From the API's "2026-04-09 22:33:00".
function formatTimestamp(value, options) {
    if (!value) return '-';
    const date = new Date(String(value).replace(' ', 'T'));
    return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, options).format(date);
}

export function formatDate(value) {
    return formatTimestamp(value, {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    });
}

export function formatDay(value) {
    return formatTimestamp(value, {month: 'short', day: 'numeric', year: 'numeric'});
}

export function formatRelativeAge(ageDays) {
    if (ageDays === null || ageDays === undefined || ageDays === '') {
        return '';
    }
    const days = Number(ageDays);
    if (!Number.isFinite(days)) return '';
    if (days < 1) return 'today';
    if (days === 1) return '1 day ago';
    if (days < 30) return `${days} days ago`;
    if (days < 365) {
        const months = Math.floor(days / 30);
        return months === 1 ? '1 month ago' : `${months} months ago`;
    }
    const years = Math.floor(days / 365);
    return years === 1 ? '1 year ago' : `${years} years ago`;
}

export function formatDistance(value, cardinal = null, estimated = false) {
    if (value === null || value === undefined || value === '') return cardinal || '-';
    const numeric = Number(value);
    const distance = Number.isFinite(numeric) ? DISTANCE_FORMATTER.format(numeric) : String(value);
    return `${estimated ? '~' : ''}${distance} mi${cardinal ? ` ${cardinal}` : ''}`;
}

export function hasBearing(properties) {
    return Number.isFinite(properties?.bearing_degrees) && Boolean(properties.bearing_cardinal);
}

export function directionArrowStyle(degrees) {
    const bearing = Number(degrees);
    return Number.isFinite(bearing) ? {transform: `rotate(${bearing}deg)`} : {};
}

export function formatBearingTitle(properties) {
    if (!hasBearing(properties)) return '';
    return `Bearing ${properties.bearing_cardinal} (${Math.round(properties.bearing_degrees)}°)`;
}
