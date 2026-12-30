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

export function formatDate(value) {
    if (!value) {
        return '-';
    }
    const date = new Date(String(value).replace(' ', 'T'));
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    }).format(date);
}

export function formatDay(value) {
    const date = new Date(String(value ?? '').replace(' ', 'T'));
    return Number.isNaN(date.getTime()) ? '-' : new Intl.DateTimeFormat(undefined, {
        month: 'short', day: 'numeric', year: 'numeric',
    }).format(date);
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
    return properties?.bearing_degrees !== null
        && properties?.bearing_degrees !== undefined
        && properties?.bearing_cardinal;
}

export function directionArrowStyle(degrees) {
    const bearing = Number(degrees);
    return Number.isFinite(bearing) ? {transform: `rotate(${bearing}deg)`} : {};
}

export function formatBearingTitle(properties) {
    const bearing = Number(properties?.bearing_degrees);
    const cardinal = properties?.bearing_cardinal;
    return Number.isFinite(bearing) && cardinal ? `Bearing ${cardinal} (${Math.round(bearing)}°)` : '';
}
