<template>
    <canvas ref="noise" class="radio-static" :class="{'is-strong': strong}" width="320" height="180" aria-hidden="true" />
</template>

<script>
const FRAME_MS = 50;
const BURST_MS = 500;

// Television static over the globe: faint while a contact is tuned in, a burst on
// changing to another, and full strength while there is no picture. It holds still
// for visitors who prefer less motion.
export default {
    name: 'RadioStatic',
    props: {
        // Whether there is no picture to show.
        strong: {type: Boolean, default: false},
        // What is tuned in. A change of it causes a burst.
        signal: {type: String, default: null},
    },
    watch: {
        signal(signal, previous) {
            if (previous !== null) this.burst();
        },
    },
    mounted() {
        this.context = this.$refs.noise.getContext('2d');
        this.image = this.context.createImageData(320, 180);
        this.pixels = new Uint32Array(this.image.data.buffer);
        this.drawnAt = 0;
        this.draw();
        if (!this.isStill()) this.frame = requestAnimationFrame(this.tick);
    },
    beforeUnmount() {
        cancelAnimationFrame(this.frame);
    },
    methods: {
        isStill() {
            return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        },
        tick(now) {
            if (now - this.drawnAt >= FRAME_MS) {
                this.drawnAt = now;
                this.draw();
            }
            this.frame = requestAnimationFrame(this.tick);
        },
        draw() {
            for (let index = 0; index < this.pixels.length; index += 1) {
                const grey = Math.random() * 220 | 0;
                this.pixels[index] = 0xff000000 | grey << 16 | grey << 8 | grey;
            }
            this.context.putImageData(this.image, 0, 0);
        },
        burst() {
            if (this.isStill()) return;
            this.fade?.cancel();
            this.fade = this.$refs.noise.animate({opacity: [0.6, 0.45, 0.06]}, {duration: BURST_MS, easing: 'ease-out'});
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
    opacity: 0.06;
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
        opacity: 0;
        transition: none;
    }
}
</style>
