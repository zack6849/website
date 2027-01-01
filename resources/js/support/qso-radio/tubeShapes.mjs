// SVG paths for what the radio's tubes can show, each on a 40x70 grid.

// Bent-wire digits. The point and comma sit in a gap 10 wide between tubes.
export const DIGIT_SHAPES = {
    0: 'M20 4C34 4 36 20 36 35C36 50 34 66 20 66C6 66 4 50 4 35C4 20 6 4 20 4Z',
    1: 'M20 4V66',
    2: 'M6 18C6 8 12 4 20 4C29 4 35 10 35 19C35 32 8 48 5 66H36',
    3: 'M6 5H34L19 28C30 28 36 36 36 46C36 58 29 66 19 66C11 66 6 62 4 54',
    4: 'M28 66V4L4 48H37',
    5: 'M33 4H10L7 31C11 27 15 26 20 26C30 26 36 34 36 45C36 58 29 66 19 66C11 66 6 62 4 55',
    6: 'M28 4C14 16 4 32 4 46C4 58 11 66 20 66C29 66 36 58 36 47C36 36 29 29 20 29C12 29 6 34 4 44',
    7: 'M4 4H36C26 22 17 42 15 66',
    8: 'M20 4C28 4 33 10 33 17C33 25 28 31 20 31C12 31 7 25 7 17C7 10 12 4 20 4ZM20 31C30 31 36 38 36 48C36 59 29 66 20 66C11 66 4 59 4 48C4 38 10 31 20 31Z',
    9: 'M12 66C26 54 36 38 36 24C36 12 29 4 20 4C11 4 4 12 4 23C4 34 11 41 20 41C28 41 34 36 36 26',
    ',': 'M6 64L3 72',
    '.': 'M5 65V65.1',
};
// The wires seen behind a lit digit; these two suggest the whole stack.
export const UNLIT_DIGIT = [DIGIT_SHAPES[8], DIGIT_SHAPES[4]];

// Letters for a segmented display, on the same grid as the digits.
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

// Every segment shows faintly behind a lit letter.
export const UNLIT_LETTER = [Object.values(SEGMENTS).join('')];

// The lit segments as one SVG path; empty for anything that cannot be shown.
export function letterShape(character) {
    const plain = character.normalize('NFD')[0].toUpperCase();
    return [...LETTERS[plain] ?? ''].map(segment => SEGMENTS[segment]).join('');
}
