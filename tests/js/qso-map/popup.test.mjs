import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPopupDescription} from '../../../resources/js/support/qso-map/popup.mjs';

// Without the buttons around explained terms; see glossary.test.mjs.
const describe = properties => buildPopupDescription(properties).replace(/<button [^>]*>|<\/button>/g, '');

test('all popup API fields are escaped and optional fields retain their presentation', () => {
    const unsafe = `<script>"&'</script>`;
    const properties = Object.fromEntries([
        'mode', 'mode_label', 'band', 'to_callsign', 'display_location', 'qso_date',
        'frequency', 'rst_received', 'to_grid', 'park_reference', 'park_name',
        'park_location', 'distance', 'bearing_cardinal', 'comments',
    ].map(field => [field, unsafe]));
    properties.category = 'POTA';
    const html = describe(properties);
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;'));
    assert.ok(html.includes('<b>POTA:</b>'));
    assert.ok(!html.includes('<b>Mode Type:</b>'));
    const minimal = describe({});
    for (const field of ['Location', 'POTA', 'RST Received', 'Grid', 'Distance', 'Comments', 'Mode Type']) {
        assert.ok(!minimal.includes(`<b>${field}:</b>`));
    }
    assert.ok(describe({mode: 'FT8', mode_label: 'Digital'}).includes('<b>Mode Type:</b> Digital'));
    assert.ok(describe({created_at: 'fallback', to_country: 'US'}).includes('<b>Date:</b> fallback'));
});
