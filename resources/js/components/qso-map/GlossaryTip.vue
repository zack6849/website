<template>
    <div v-show="text" id="glossary-tip" ref="tip" class="glossary-tip" role="tooltip" :style="{left: `${left}px`, top: `${top}px`}" v-text="text" />
</template>

<script>
import {GLOSSARY} from '../../support/qso-map/glossary.mjs';

const GAP_PX = 8;

// Explains whichever [data-term] is hovered, focused or tapped, anywhere on the page.
// It listens on the document because the map popup's terms are not Vue's.
export default {
    name: 'GlossaryTip',
    data() {
        return {text: '', left: 0, top: 0};
    },
    created() {
        this.term = null;
        this.listeners = {
            pointerover: event => { if (event.pointerType !== 'touch') this.showFor(event); },
            pointerout: event => { if (event.pointerType !== 'touch') this.hide(); },
            focusin: event => this.showFor(event),
            focusout: () => this.hide(),
            click: event => this.showFor(event),
            keydown: event => { if (event.key === 'Escape') this.hide(); },
        };
    },
    mounted() {
        for (const [type, listener] of Object.entries(this.listeners)) document.addEventListener(type, listener);
        // Scrolling, including inside the logbook, would leave the tip behind.
        document.addEventListener('scroll', this.hide, true);
    },
    beforeUnmount() {
        for (const [type, listener] of Object.entries(this.listeners)) document.removeEventListener(type, listener);
        document.removeEventListener('scroll', this.hide, true);
    },
    methods: {
        async showFor(event) {
            const term = event.target.closest?.('[data-term]');
            this.hide();
            if (!term) return;
            this.term = term;
            this.text = GLOSSARY[term.dataset.term] ?? '';
            term.setAttribute('aria-describedby', 'glossary-tip');
            await this.$nextTick();
            if (this.term === term) this.placeBy(term);
        },
        // Below the term, or above it near the bottom of the window.
        placeBy(term) {
            const box = term.getBoundingClientRect();
            const {offsetWidth: width, offsetHeight: height} = this.$refs.tip;
            const room = document.documentElement.clientWidth - width - GAP_PX;
            this.left = Math.max(GAP_PX, Math.min(box.left, room));
            const below = box.bottom + GAP_PX;
            this.top = below + height > window.innerHeight ? box.top - height - GAP_PX : below;
        },
        hide() {
            this.term?.removeAttribute('aria-describedby');
            this.term = null;
            this.text = '';
        },
    },
};
</script>

<style>
.glossary-term {
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    text-decoration: underline dotted;
    text-underline-offset: 3px;
    cursor: help;
}

.glossary-term:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
}

.glossary-tip {
    position: fixed;
    z-index: 50;
    max-width: min(280px, calc(100vw - 16px));
    padding: 8px 11px;
    font: 13px/1.45 Arial, Helvetica, sans-serif;
    color: #fff;
    background: #26251f;
    border: 1px solid #77746a;
    border-radius: 4px;
    pointer-events: none;
}
</style>
