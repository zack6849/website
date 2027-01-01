// The loaded contacts as stations on a radio dial, lowest frequency first.

// Band edges in kHz, so that the dial shows the whole band, not just the part used.
const BAND_EDGES = {
    '160M': [1800, 2000], '80M': [3500, 4000], '40M': [7000, 7300], '30M': [10100, 10150],
    '20M': [14000, 14350], '17M': [18068, 18168], '15M': [21000, 21450], '12M': [24890, 24990],
    '10M': [28000, 29700], '6M': [50000, 54000],
};
const TICK_SPACINGS = [10, 25, 50, 100, 250, 500, 1000];
const MAX_TICKS = 9;

// As displayed, to the nearest kHz. Null when the log has no frequency.
export function kilohertz(contact) {
    const frequency = Number(contact?.properties.frequency);
    return frequency > 0 ? Math.round(frequency * 1000) : null;
}

// As the tubes show it: "14.076", or blanks to leave them unlit when there is none.
export function formatMegahertz(khz) {
    return khz === null ? '  .   ' : (khz / 1000).toFixed(3);
}

// Contacts sharing a frequency run newest first.
export function tuningOrder(contacts) {
    return contacts
        .filter(contact => kilohertz(contact) !== null)
        .sort((a, b) => kilohertz(a) - kilohertz(b)
            || String(b.properties.qso_date).localeCompare(String(a.properties.qso_date)));
}

// One mark for each frequency: {khz, count, index}, index being its first station.
export function dialMarks(stations) {
    const marks = [];
    stations.forEach((station, index) => {
        const khz = kilohertz(station);
        if (marks.at(-1)?.khz === khz) {
            marks.at(-1).count += 1;
        } else {
            marks.push({khz, count: 1, index});
        }
    });
    return marks;
}

// The station a turn away. Coarse turns move by whole frequencies instead of contacts.
export function turnTo(stations, index, steps, coarse = false) {
    if (!coarse) return Math.max(0, Math.min(stations.length - 1, index + steps));
    const marks = dialMarks(stations);
    const current = marks.findLastIndex(mark => mark.index <= index);
    return marks[Math.max(0, Math.min(marks.length - 1, current + steps))]?.index ?? 0;
}

// Where a station sits among those sharing its frequency, or null if it is alone.
export function sharedFrequency(stations, index) {
    const mark = dialMarks(stations).findLast(({index: first}) => first <= index);
    if (!mark || mark.count === 1) return null;
    return {position: index - mark.index + 1, count: mark.count};
}

// The marks for each of these bands, including bands without any.
export function dialBands(stations, bands) {
    const marks = dialMarks(stations);
    return bands.map(band => ({
        band, marks: marks.filter(({index}) => stations[index].properties.band === band),
    }));
}

// Null for an unknown band without contacts, which has no scale to draw.
export function dialRange(band, marks) {
    if (!BAND_EDGES[band] && marks.length === 0) return null;
    const used = marks.map(({khz}) => khz);
    const [low, high] = BAND_EDGES[band] ?? [Math.min(...used) - 5, Math.max(...used) + 5];
    return [Math.min(low, ...used), Math.max(high, ...used)];
}

export function dialTicks([low, high]) {
    const spacing = TICK_SPACINGS.find(size => (high - low) / size <= MAX_TICKS) ?? 1000;
    const ticks = [];
    for (let khz = Math.ceil(low / spacing) * spacing; khz <= high; khz += spacing) ticks.push(khz);
    return ticks;
}
