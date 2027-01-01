<template>
    <section class="radio-case radio-box" aria-label="Logbook totals">
        <div class="radio-panel radio-box-face">
            <div class="radio-groups" aria-live="polite">
                <fieldset class="radio-group">
                    <legend class="radio-label">Totals</legend>
                    <dl>
                        <div v-for="stat in stats" :key="stat.label" :class="{'radio-extra': stat.isExtra}">
                            <dt class="radio-label" v-text="stat.label" />
                            <dd><NixieDisplay :value="padded(stat.from, counterCapacity)" /></dd>
                        </div>
                    </dl>
                </fieldset>
                <fieldset class="radio-group radio-record">
                    <legend class="radio-label">Farthest contact</legend>
                    <dl>
                        <div>
                            <dt class="radio-label">Miles</dt>
                            <dd><NixieDisplay :value="padded(row => row.farthest?.distance)" /></dd>
                        </div>
                        <div class="radio-record-country">
                            <dt class="radio-label">Country</dt>
                            <dd><NixieDisplay :value="country" letters /></dd>
                        </div>
                    </dl>
                </fieldset>
            </div>
            <div class="radio-box-switches">
                <RadioKeySwitch v-model="band" label="Band" :options="bands" />
                <RadioKeySwitch v-model="type" label="Mode" :options="types" />
            </div>
        </div>
    </section>
</template>

<script>
import {ALL, byWavelength} from '../../support/qso-map/filters.mjs';
import NixieDisplay from './NixieDisplay.vue';
import RadioKeySwitch from './RadioKeySwitch.vue';

// Holds the place of a comma. Unlike a plain space, it is not a tube.
const COMMA_GAP = '\u2008';
const NOTHING = {total: 0, regions: 0, states: 0, parks: 0, best_day: 0, days: 0, farthest: null};
// The extras show only where there is room, beside the radio.
const STATS = [
    {label: 'Contacts', from: row => row.total},
    {label: 'Countries & regions', from: row => row.regions},
    {label: 'US states', from: row => row.states, isExtra: true},
    {label: 'Parks', from: row => row.parks, isExtra: true},
    {label: 'Most in a day', from: row => row.best_day, isExtra: true},
    {label: 'Days on air', from: row => row.days, isExtra: true},
];
// The totals all get the same window, of four tubes.
const COUNTER_CAPACITY = 9999;

function formatNumber(number) {
    return number.toLocaleString('en-US');
}

// The logbook's totals and farthest contact, as a scoreboard beside the radio, or on
// top of it on narrower screens.
// Its switches are its own: the radio's band and mode do not affect it.
export default {
    name: 'RadioCounterBox',
    components: {NixieDisplay, RadioKeySwitch},
    props: {
        // From LogbookStatsService::breakdown()
        breakdown: {type: Array, required: true},
    },
    data() {
        return {band: ALL, type: ALL, stats: STATS, counterCapacity: COUNTER_CAPACITY};
    },
    computed: {
        bands() {
            return [ALL, ...byWavelength(this.optionsOf('band'))];
        },
        types() {
            return [ALL, ...this.optionsOf('mode_type')];
        },
        totals() {
            return this.breakdown.find(row => row.band === this.band && row.mode_type === this.type) ?? NOTHING;
        },
        // One tube for each letter of the longest name, with the unused ones unlit.
        country() {
            const longest = Math.max(...this.breakdown.map(row => row.farthest?.to_country?.length ?? 0));
            return (this.totals.farthest?.to_country ?? '').padEnd(longest);
        },
    },
    methods: {
        optionsOf(field) {
            return [...new Set(this.breakdown.map(row => row[field]))].filter(option => option !== ALL);
        },
        // The number with leading zeros, so that every tube is lit and none come or go. There
        // are enough for the largest number of its kind, or for the capacity if that is more.
        padded(numberFrom, capacity = 0) {
            const largest = Math.max(capacity, ...this.breakdown.map(row => numberFrom(row) ?? 0));
            const zeros = formatNumber(largest).replace(/\d/g, '0');
            const number = numberFrom(this.totals);
            if (number === undefined) return zeros.replaceAll('0', ' ').replaceAll(',', COMMA_GAP);
            const digits = formatNumber(number);
            return zeros.slice(0, zeros.length - digits.length) + digits;
        },
    },
};
</script>

<style>
.radio-box {
    width: min(94%, 1020px);
    margin: 0 auto 10px;
}

.radio-box-face {
    display: grid;
    gap: 16px;
    padding: 24px;
}

.radio-groups {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
}

/* Outlined, with the title breaking the line. */
.radio-group {
    min-width: 0;
    padding: 8px 14px 13px;
    border: 1.5px solid #e4ddcb80;
    border-radius: 5px;
}

.radio-group legend {
    margin-left: -4px;
    padding: 0 7px;
}

.radio-group dl {
    display: flex;
    flex-wrap: wrap;
    gap: 14px 22px;
}

.radio-group dt {
    font-size: 13px;
    white-space: nowrap;
}

.radio-group dd {
    display: flex;
    align-items: center;
    min-height: 44px;
    margin-top: 5px;
}

.radio-group .nixie {
    font-size: 30px;
}

.radio-record-country {
    flex: 1;
    min-width: 0;
    container-type: inline-size;
}

/* Long names get smaller tubes: each is about 0.88em wide with a thin outline, plus the frame. */
.radio-group .radio-record-country .nixie {
    font-size: min(30px, calc((100cqw - var(--tubes) * 2px) / (var(--tubes) * 0.88 + 0.5)));
}

.radio-box-switches {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    gap: 12px 28px;
}

.radio-box .radio-keys button {
    text-transform: uppercase;
}

@media (max-width: 1279px) {
    .radio-extra {
        display: none;
    }
}

@media (max-width: 899px) {
    .radio-box-switches {
        grid-template-columns: minmax(0, 1fr);
    }

    .radio-box-switches .radio-label {
        width: 44px;
    }
}

@media (max-width: 1023px) {
    .radio-groups {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
    }
}

@media (max-width: 639px) {
    .radio-box-face {
        gap: 12px;
        padding: 22px 10px 20px;
    }

    .radio-group {
        padding: 5px 10px 10px;
    }

    .radio-group dl {
        gap: 8px 10px;
    }

    .radio-group:not(.radio-record) dl {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: end;
    }

    .radio-group dt {
        font-size: 12px;
        letter-spacing: 0.02em;
        white-space: normal;
    }

    .radio-record-country {
        flex-basis: 100%;
    }

    .radio-group dd {
        min-height: 0;
    }

    .radio-group .nixie {
        font-size: clamp(20px, 5.8vw, 24px);
    }

    .radio-box-switches {
        gap: 8px;
    }

    .radio-box .radio-keys {
        gap: 6px;
    }

    .radio-box .radio-keys button {
        flex-basis: 0;
        padding: 0;
        font-size: 13px;
    }

    .radio-box .radio-keys-row {
        gap: 2px;
    }
}

/* The scoreboard: two counters to a row, standing on the same ground as the radio. */
@media (min-width: 1280px) {
    .radio-box {
        grid-area: 2 / 2;
        align-self: end;
        width: auto;
        margin: 0;
    }

    .radio-box-face {
        padding: 24px 14px;
    }

    .radio-groups {
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
    }

    .radio-group {
        padding: 6px 12px 12px;
    }

    .radio-group dl {
        display: grid;
        grid-template-columns: auto auto;
        justify-content: space-between;
        gap: 9px 12px;
    }

    .radio-group.radio-record dl {
        grid-template-columns: minmax(0, 1fr);
    }

    .radio-group dd {
        min-height: 0;
        margin-top: 3px;
    }

    .radio-group .nixie {
        font-size: 28px;
    }

    .radio-box-switches {
        grid-template-columns: minmax(0, 1fr);
    }

    .radio-box .radio-keys {
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
    }

    .radio-box .radio-keys button {
        padding: 0 4px;
    }
}
</style>
