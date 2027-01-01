<template>
    <div class="radio-corkboard">
        <div class="radio-note"><slot /></div>
    </div>
</template>

<script>
// A note pinned to the wall, on a corkboard where there is room beside the radio.
export default {name: 'RadioCorkboard'};
</script>

<style>
/* Courier Prime, under the SIL Open Font License beside it. */
@font-face {
    font-family: "Courier Prime";
    src: url('../../../fonts/courier-prime/courier-prime-latin-400-normal.woff2') format('woff2');
    font-display: swap;
}

.radio-corkboard {
    max-width: 560px;
    margin: 0 auto 28px;
}

/* A typed index card. */
.radio-note {
    position: relative;
    padding: 30px 22px 18px;
    background: #ece4cf;
    box-shadow: 1px 3px 7px #0009;
    transform: rotate(-0.8deg);
}

/* The pushpin, seen from the front. */
.radio-note::before {
    content: "";
    position: absolute;
    top: 9px;
    left: calc(50% - 7px);
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: radial-gradient(circle, #8e2117 0 3.5px, #b5301f 4px);
    box-shadow: 2px 4px 3px #0007;
}

.radio-note > div {
    margin: 0;
}

.radio-note p {
    max-width: none;
    font: 16px/1.45 "Courier Prime", "Courier New", monospace;
    color: #2a261d;
}

.radio-note p + p {
    margin-top: 0.7em;
}

.radio-note p:nth-of-type(3) {
    font-size: 14px;
    color: #5a5343;
}

.radio-note a {
    text-decoration: underline;
    text-underline-offset: 3px;
    color: #1d4f45;
}

@media (max-width: 639px) {
    .radio-corkboard {
        margin: 0 6px 22px;
    }

    .radio-note {
        padding: 28px 16px 14px;
    }

    .radio-note p {
        font-size: 15px;
    }
}

/* Cork004 from ambientcg.com (CC0), in a frame of the same wood as the desk. */
@media (min-width: 1280px) {
    .radio-corkboard {
        position: relative;
        align-self: center;
        justify-self: center;
        width: 100%;
        max-width: 420px;
        margin: 0;
        padding: 12px;
        background: linear-gradient(#0a060440, #0a060440), url('../../../img/radio-room/desk.webp') 30% 60% / 700px;
        border-radius: 2px;
        box-shadow: 0 0 0 1px #0a0604, 4px 10px 18px #000a;
    }

    .radio-note {
        margin: 30px 34px;
    }

    .radio-corkboard::before {
        content: "";
        position: absolute;
        inset: 12px;
        background: linear-gradient(#1a0f0673, #1a0f0673), url('../../../img/radio-room/cork.webp') 0 0 / 420px;
        box-shadow: inset 0 0 0 1px #0a0604, inset 1px 3px 7px #000a;
    }
}
</style>
