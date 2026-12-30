// Letters for a segmented display, on the same 40x70 grid as the nixie digits.
// Segments: a top, b/c right, d bottom, e/f left, g/n middle left/right,
// i/l centre upright, h/j/k/m the diagonals (upper left/right, lower left/right).
const SEGMENTS = {
    a: 'M8 5H32', b: 'M35 9V31', c: 'M35 39V61', d: 'M8 65H32', e: 'M5 39V61', f: 'M5 9V31',
    g: 'M9 35H16', n: 'M24 35H31', i: 'M20 10V30', l: 'M20 40V60',
    h: 'M9 11L17 29', j: 'M31 11L23 29', k: 'M9 59L17 41', m: 'M31 59L23 41',
};
const LETTERS = {
    A: 'abcefgn', B: 'abcdnil', C: 'adef', D: 'abcdil', E: 'adefgn', F: 'aefgn', G: 'acdefn',
    H: 'bcefgn', I: 'adil', J: 'bcde', K: 'efgjm', L: 'def', M: 'bcefhj', N: 'bcefhm',
    O: 'abcdef', P: 'abefgn', Q: 'abcdefm', R: 'abefgnm', S: 'acdfgn', T: 'ail', U: 'bcdef',
    V: 'efjk', W: 'bcefkm', X: 'hjkm', Y: 'hjl', Z: 'adjk', '-': 'gn', '/': 'jk',
};

export const ALL_SEGMENTS = Object.values(SEGMENTS).join('');

// The lit segments as one SVG path; empty for anything that cannot be shown.
export function letterShape(character) {
    const plain = character.normalize('NFD')[0].toUpperCase();
    return [...LETTERS[plain] ?? ''].map(segment => SEGMENTS[segment]).join('');
}
