// Geometry for the radio's round parts. Angles are in degrees, clockwise from the top.

export function pointOnDial([x, y], radius, degrees) {
    const radians = degrees * Math.PI / 180;
    return [x + radius * Math.sin(radians), y - radius * Math.cos(radians)]
        .map(value => Math.round(value * 10) / 10);
}

// A line outwards from one radius to another, as an SVG path.
export function tickPath(center, from, to, degrees) {
    return `M${pointOnDial(center, from, degrees)}L${pointOnDial(center, to, degrees)}`;
}

// Signed degrees, from -180 up to 180, to turn from one heading to another.
export function shortestTurn(from, to) {
    return (((to - from) % 360) + 540) % 360 - 180;
}

const SWING_STEPS = 60;
const SWING_HALF_TURNS = 9;
const SWING_DECAY = 5;
const MIN_KICK_DEGREES = 12;

// The angles of a sprung needle moving to a new reading, evenly spaced in time: it
// overshoots, rocks and settles, stopping dead at either peg. Short moves get a kick,
// or their bounce would be too small to see.
export function needleSwing(from, to, [lowPeg, highPeg]) {
    const travel = to - from;
    const kick = Math.sign(travel) * Math.max(0, MIN_KICK_DEGREES - Math.abs(travel) / 2);
    const angles = Array.from({length: SWING_STEPS}, (_, step) => {
        const time = step / SWING_STEPS;
        const phase = Math.PI * SWING_HALF_TURNS * time;
        const swing = (kick * Math.sin(phase) - travel * Math.cos(phase)) * Math.exp(-SWING_DECAY * time);
        return Math.max(lowPeg, Math.min(highPeg, to + swing));
    });
    return [...angles, to];
}
