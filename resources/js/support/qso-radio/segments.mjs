// Text for a display of 14-segment characters, in the DSEG14 font.
const MISSING = /[^A-Z0-9 "$%&'()*+,\-./:<=>?@\\^_`|°]/gi;
// More than any panel has room for; the rest is cut off.
const CELLS = 60;

// Without accents, and without letters the segments cannot form.
export function segmentText(text) {
    return String(text ?? '').normalize('NFD').replace(MISSING, '').trim();
}

// Every segment of the line's characters, for the unlit ones behind the text. The
// colon and period sit between characters, so they have to stay where they are.
export function unlitSegments(text) {
    return text.replace(/[^:.]/g, '~') + '~'.repeat(CELLS);
}
