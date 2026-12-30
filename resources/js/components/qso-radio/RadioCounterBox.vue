<template>
    <section class="radio-case radio-box" aria-label="Logbook totals">
        <div class="radio-box-face">
            <dl class="radio-counters" aria-live="polite">
                <div>
                    <dt class="radio-label">Contacts</dt>
                    <dd><NixieDisplay :value="padded(totals, row => row.total)" /></dd>
                </div>
                <div>
                    <dt class="radio-label">Countries &amp; regions</dt>
                    <dd><NixieDisplay :value="padded(totals, row => row.regions)" /></dd>
                </div>
                <div v-for="row in records" :key="row.mode" class="radio-record" :class="{'is-leading': row.mode === leadingMode}">
                    <dt class="radio-label" v-text="`Farthest by ${row.mode} (mi)`" />
                    <dd>
                        <NixieDisplay :value="row.distance" />
                        <div class="radio-record-country">
                            <NixieDisplay :value="row.country" letters />
                        </div>
                    </dd>
                </div>
            </dl>
            <div class="radio-box-switches">
                <RadioKeySwitch v-model="band" label="Band" :options="bands" />
                <RadioKeySwitch v-model="mode" label="Mode" :options="modes" />
            </div>
        </div>
    </section>
</template>

<script>
import {ALL, byWavelength} from '../../support/qso-map/filters.mjs';
import NixieDisplay from './NixieDisplay.vue';
import RadioKeySwitch from './RadioKeySwitch.vue';

// Holds the place of an unlit comma. Unlike a plain space, it is not a tube.
const UNLIT_COMMA = '\u2008';
const NOTHING = {total: 0, regions: 0, farthest: null};

// The logbook's totals and records, as a scoreboard beside the radio. On narrower
// screens it stands on top of the radio and shows only the leading record.
// Its switches are its own: the radio's band and mode do not affect it.
export default {
    name: 'RadioCounterBox',
    components: {NixieDisplay, RadioKeySwitch},
    props: {
        // From LogbookStatsService::breakdown()
        breakdown: {type: Array, required: true},
    },
    data() {
        return {band: ALL, mode: ALL};
    },
    computed: {
        bands() {
            return [ALL, ...byWavelength(this.optionsOf('band'))];
        },
        modes() {
            return [ALL, ...this.optionsOf('mode').sort()];
        },
        totals() {
            return this.totalsFor(this.band, this.mode);
        },
        // Busiest first, whatever the switches say, so the rows never move.
        recordModes() {
            const contactsIn = mode => this.totalsFor(ALL, mode).total;
            return this.optionsOf('mode').sort((a, b) => contactsIn(b) - contactsIn(a));
        },
        leadingMode() {
            if (this.mode !== ALL) return this.mode;
            return this.totals.farthest?.mode ?? this.recordModes[0];
        },
        // The modes that are switched off keep their row, unlit.
        records() {
            return this.recordModes.map(mode => {
                const isOn = this.mode === ALL || this.mode === mode;
                const totals = isOn ? this.totalsFor(this.band, mode) : NOTHING;
                return {
                    mode,
                    distance: this.padded(totals, row => row.farthest?.distance),
                    country: (totals.farthest?.to_country ?? '').padEnd(this.longestCountry),
                };
            });
        },
        longestCountry() {
            return Math.max(...this.breakdown.map(row => row.farthest?.to_country?.length ?? 0));
        },
    },
    methods: {
        optionsOf(field) {
            return [...new Set(this.breakdown.map(row => row[field]))].filter(option => option !== ALL);
        },
        totalsFor(band, mode) {
            return this.breakdown.find(row => row.band === band && row.mode === mode) ?? NOTHING;
        },
        // Leading zeros light every tube, so each counter always fits its largest number.
        // With no number at all, the tubes stay unlit.
        padded(totals, numberFrom) {
            const largest = Math.max(...this.breakdown.map(row => numberFrom(row) ?? 0)).toLocaleString('en-US');
            const number = numberFrom(totals)?.toLocaleString('en-US');
            if (number === undefined) return largest.replace(/\d/g, ' ').replaceAll(',', UNLIT_COMMA);
            return largest.replace(/\d/g, '0').slice(0, largest.length - number.length) + number;
        },
    },
};
</script>

<style>
.radio-box {
    width: min(94%, 1020px);
    margin: 0 auto 9px;
    padding: 9px;
}

/* Rubber feet, resting on the radio. */
.radio-box::after {
    content: "";
    position: absolute;
    inset: auto 34px -9px;
    height: 9px;
    background: linear-gradient(90deg, #1b1a17 46px, #0000 46px calc(100% - 46px), #1b1a17 calc(100% - 46px));
}

.radio-box-face {
    background: #0d0c0b;
    border-radius: 3px;
    box-shadow: inset 0 0 0 1px #000, inset 0 2px 10px #000;
}

.radio-box-switches {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    gap: 12px 28px;
    padding: 0 24px 16px;
}

.radio-counters {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    padding: 14px 0;
}

.radio-counters > div {
    padding: 0 24px;
}

.radio-counters > div + div {
    border-left: 1px solid #3a3933;
}

.radio-counters dd {
    display: flex;
    align-items: center;
    min-height: 44px;
    margin-top: 8px;
}

.radio-counters .nixie {
    font-size: 32px;
}

/* Only the scoreboard has room for the rest. */
@media (max-width: 1279px) {
    .radio-record:not(.is-leading) {
        display: none !important;
    }
}

.radio-record dd {
    gap: 14px;
}

.radio-record-country {
    flex: 1;
    min-width: 0;
    container-type: inline-size;
}

/* Long names get smaller tubes: each is about 0.9em wide, plus the frame. */
.radio-counters .radio-record-country .nixie {
    font-size: min(32px, calc(100cqw / (var(--tubes) * 0.9 + 0.5)));
}

@media (max-width: 899px) {
    .radio-box-switches {
        grid-template-columns: minmax(0, 1fr);
        padding: 0 16px 14px;
    }

    .radio-box-switches .radio-label {
        width: 40px;
    }

    .radio-counters {
        grid-template-columns: auto 1fr;
    }

    .radio-counters > div {
        padding: 0 16px;
    }

    .radio-counters > .radio-record {
        grid-column: 1 / -1;
        margin-top: 12px;
        padding-top: 12px;
        border: 0;
        border-top: 1px solid #3a3933;
    }
}

@media (max-width: 639px) {
    .radio-box {
        padding: 6px;
    }

    .radio-box-switches {
        gap: 8px;
        padding: 0 8px 10px;
    }

    .radio-box-switches .radio-label {
        width: auto;
        font-size: 10px;
    }

    .radio-box .radio-keys {
        gap: 6px;
    }

    .radio-box .radio-keys button {
        flex-basis: 0;
        padding: 0;
        font-size: 12px;
    }

    .radio-box .radio-keys-row {
        gap: 2px;
    }

    .radio-counters {
        padding: 10px 0;
    }

    .radio-counters > div {
        padding: 0 12px;
    }

    .radio-counters .radio-label {
        font-size: 10.5px;
    }

    .radio-counters dd {
        min-height: 0;
        margin-top: 6px;
    }

    .radio-counters .nixie {
        font-size: 23px;
    }

    .radio-counters > .radio-record {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        margin-top: 10px;
        padding-top: 10px;
    }

    .radio-record dt {
        margin-right: auto;
    }

    .radio-record dd {
        display: contents;
    }

    .radio-record-country {
        flex: 1 0 100%;
        text-align: right;
    }
}

/* The scoreboard: one column as tall as the radio, a row to each record. */
@media (min-width: 1280px) {
    .radio-box {
        order: 1;
        width: auto;
        margin: 0;
    }

    .radio-box::after {
        content: none;
    }

    .radio-box-face {
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .radio-counters {
        flex: 1;
        grid-template-columns: auto minmax(0, 1fr);
        grid-auto-rows: 1fr;
        padding: 0;
    }

    .radio-counters > div {
        display: grid;
        align-content: center;
        padding: 10px 14px;
    }

    .radio-counters .radio-label {
        font-size: 11px;
    }

    .radio-counters > .radio-record {
        grid-column: 1 / -1;
        border: 0;
        border-top: 1px solid #3a3933;
    }

    .radio-record dd {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
    }

    .radio-record dd > .nixie {
        align-self: flex-start;
    }

    .radio-box-switches {
        grid-template-columns: minmax(0, 1fr);
        gap: 14px;
        padding: 16px 14px 14px;
        border-top: 1px solid #3a3933;
    }

    .radio-box .radio-keys {
        flex-direction: column;
        align-items: stretch;
        gap: 6px;
    }

    .radio-box .radio-keys button {
        padding: 0 4px;
    }
}
</style>
