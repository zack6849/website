<template>
    <canvas ref="noise" class="radio-static" :class="{'is-strong': strong}" :width="width" :height="height" aria-hidden="true" />
</template>

<script>
import {prefersReducedMotion} from '../../support/qso-radio/motion.mjs';

// Coarse, like the lines of a real picture.
const SIZE = {width: 320, height: 180};
const FRAME_MS = 50;
const BURST_MS = 500;
// Matches the transition below.
const FADE_MS = 600;

// Television static over the globe while there is no picture, and in a burst on
// changing contacts. Otherwise there is none, and nothing is drawn. Visitors who
// prefer less motion never see it.
export default {
    name: 'RadioStatic',
    props: {
        // Whether there is no picture to show.
        strong: {type: Boolean, default: false},
        // What is tuned in. A change of it causes a burst.
        signal: {type: String, default: null},
    },
    data() {
        return SIZE;
    },
    watch: {
        signal(signal, previous) {
            if (previous !== null) this.burst();
        },
        strong() { this.run(FADE_MS); },
    },
    mounted() {
        this.context = this.$refs.noise.getContext('2d');
        this.image = this.context.createImageData(SIZE.width, SIZE.height);
        this.pixels = new Uint32Array(this.image.data.buffer);
        this.drawnAt = 0;
        this.frame = null;
        this.run();
    },
    beforeUnmount() {
        cancelAnimationFrame(this.frame);
    },
    methods: {
        // Keeps drawing for this long, and for as long as there is no picture.
        run(milliseconds = 0) {
            if (prefersReducedMotion()) return;
            this.until = performance.now() + milliseconds;
            this.frame ??= requestAnimationFrame(this.tick);
        },
        tick(now) {
            if (now - this.drawnAt >= FRAME_MS) {
                this.drawnAt = now;
                this.draw();
            }
            const isShowing = this.strong || now < this.until;
            this.frame = isShowing ? requestAnimationFrame(this.tick) : null;
        },
        draw() {
            for (let index = 0; index < this.pixels.length; index += 1) {
                const grey = Math.random() * 220 | 0;
                this.pixels[index] = 0xff000000 | grey << 16 | grey << 8 | grey;
            }
            this.context.putImageData(this.image, 0, 0);
        },
        burst() {
            if (prefersReducedMotion()) return;
            this.fade?.cancel();
            this.fade = this.$refs.noise.animate({opacity: [0.6, 0.45, 0]}, {duration: BURST_MS, easing: 'ease-out'});
            this.run(BURST_MS);
        },
    },
};
</script>

<style>
.radio-static {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    object-fit: cover;
    image-rendering: pixelated;
    pointer-events: none;
    transition: opacity 0.6s;
}

.radio-static.is-strong {
    opacity: 0.55;
}

@media (prefers-reduced-motion: reduce) {
    .radio-static {
        display: none;
    }
}
</style>
