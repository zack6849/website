<template>
    <section class="radio-case radio-box" aria-label="Logbook totals">
        <div class="radio-box-face">
            <dl class="radio-counters" aria-live="polite">
                <div>
                    <dt class="radio-label">Contacts</dt>
                    <dd><NixieDisplay :value="padded('total')" /></dd>
                </div>
                <div>
                    <dt class="radio-label">Countries &amp; regions</dt>
                    <dd><NixieDisplay :value="padded('regions')" /></dd>
                </div>
                <div class="radio-record">
                    <dt class="radio-label" v-text="record ? `Farthest by ${record.mode} (mi)` : 'Farthest (mi)'" />
                    <dd>
                        <NixieDisplay :value="record ? record.distance.toLocaleString('en-US') : '    '" />
                        <div class="radio-record-country">
                            <NixieDisplay :value="record?.to_country || '       '" letters />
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

const NOTHING = {total: 0, regions: 0, farthest: null};

// The logbook's totals, as a frequency counter standing on top of the radio.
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
        record() {
            return this.totals.farthest;
        },
    },
    methods: {
        optionsOf(field) {
            return [...new Set(this.breakdown.map(row => row[field]))].filter(option => option !== ALL);
        },
        totalsFor(band, mode) {
            return this.breakdown.find(row => row.band === band && row.mode === mode) ?? NOTHING;
        },
        // Leading tubes stay unlit, so the counter keeps its width.
        padded(field) {
            const missing = String(this.totalsFor(ALL, ALL)[field]).length - String(this.totals[field]).length;
            return ' '.repeat(missing) + this.totals[field].toLocaleString('en-US');
        },
    },
};
</script>

<style>
.radio-box {
    width: min(94%, 900px);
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
</style>
