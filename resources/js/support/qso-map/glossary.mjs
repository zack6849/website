// Plain explanations of radio jargon. Mark up a term with termHtml(), or in a
// template with a button like it, and GlossaryTip.vue shows its explanation.
export const GLOSSARY = {
    qso: 'A contact: two stations heard each other and swapped details.',
    band: 'A range of frequencies, named for its wavelength in meters. Different bands reach farther at different times of day.',
    mode: 'How the signal carries the message: by voice, as computer data, or even as pictures.',
    rst: 'How well they heard me. For voice, 59 is perfect: readability out of 5, then strength out of 9. For digital modes it is decibels compared to the noise, so -10 is weak but readable.',
    grid: 'Maidenhead grid square, a short code for a place on Earth. More characters mean a more exact spot.',
    pota: 'Parks on the Air: hams set up portable stations in parks, and others try to contact them.',
    ssb: 'Single sideband, the usual way to talk by voice over long distances.',
    ft8: 'A digital mode where computers trade very short messages in 15-second turns. It gets through when a voice could not.',
    ft4: 'A faster version of FT8, with 7.5-second turns.',
    sstv: 'Slow-scan television: still pictures sent as sound.',
};

// label must already be safe HTML.
export function termHtml(term, label) {
    if (!Object.hasOwn(GLOSSARY, term)) return label;
    return `<button type="button" class="glossary-term" data-term="${term}">${label}</button>`;
}
