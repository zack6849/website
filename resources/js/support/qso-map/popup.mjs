import {formatDistance} from './contacts.mjs';
import {termHtml} from './glossary.mjs';

// Same entities as lodash.escape; every API-supplied popup field passes through here.
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
}

export function buildPopupDescription(properties) {
    const mode = escapeHtml(properties.mode);
    const modeLabel = escapeHtml(properties.mode_label);
    const location = escapeHtml(properties.display_location ?? properties.to_country ?? '');
    const parkDetails = [properties.park_reference, properties.park_name, properties.park_location]
        .map(escapeHtml).filter(Boolean).join(' - ');
    const distance = escapeHtml(formatDistance(
        properties.distance, properties.bearing_cardinal, properties.distance_estimated,
    ));
    const comments = String(properties.comments ?? '').trim();
    const field = (label, value) => `<div><b>${label}:</b> ${value}</div>`;

    let html = `<div><div><b>${termHtml(String(properties.mode ?? '').toLowerCase(), mode)} ${termHtml('qso', 'QSO')} w/ ${escapeHtml(properties.to_callsign)}</b></div>`;
    html += field('Date', escapeHtml(properties.qso_date ?? properties.created_at ?? ''));
    html += field(termHtml('band', 'Band'), escapeHtml(properties.band));
    if (modeLabel !== '' && modeLabel !== mode) html += field(termHtml('mode', 'Mode Type'), modeLabel);
    html += field('Frequency', `${escapeHtml(properties.frequency)} MHz`);
    if (location !== '') html += field('Location', location);
    if (properties.category === 'POTA' && parkDetails !== '') html += field(termHtml('pota', 'POTA'), parkDetails);
    if (escapeHtml(properties.rst_received) !== '') html += field(termHtml('rst', 'RST Received'), escapeHtml(properties.rst_received));
    if (escapeHtml(properties.to_grid) !== '') html += field(termHtml('grid', 'Grid'), escapeHtml(properties.to_grid));
    if (distance !== '-') html += field('Distance', distance);
    if (comments !== '') html += field('Comments', escapeHtml(comments));
    return `${html}</div>`;
}
