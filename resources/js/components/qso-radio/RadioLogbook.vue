<template>
    <!-- Takes the table's props and events too: they fall through to it. -->
    <QSOContactTable class="radio-log">
        <template #controls>
            <div class="log-controls">
                <label>
                    Search logbook
                    <input v-model.trim="search" type="search" placeholder="Callsign, grid, country, comments" />
                </label>
                <div role="group" aria-labelledby="log-sort-label">
                    <div id="log-sort-label">Sort</div>
                    <div class="log-sorts">
                        <button
                            v-for="option in sortOptions"
                            :key="option.value"
                            type="button"
                            :aria-pressed="option.value === filters.sort"
                            @click="update({sort: option.value})"
                            v-text="option.label"
                        />
                    </div>
                </div>
            </div>
        </template>
    </QSOContactTable>
</template>

<script>
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import {SORT_OPTIONS} from '../../support/qso-map/filters.mjs';
import QSOContactTable from '../qso-map/QSOContactTable.vue';

// The contacts table as a paper logbook, with its own search and sort.
export default {
    name: 'RadioLogbook',
    components: {QSOContactTable},
    props: {
        filters: {type: Object, required: true},
    },
    emits: ['update:filters'],
    data() {
        return {sortOptions: SORT_OPTIONS};
    },
    computed: {
        search: {
            get() { return this.filters.search; },
            set(search) { this.update({search}); },
        },
    },
    methods: {
        update(changes) {
            this.$emit('update:filters', {...this.filters, ...changes});
        },
    },
};
</script>

<style>
/* A printed form with handwritten entries. */
.radio-log {
    --ink: #1d2f6f;
    --rule: #a9c4bd;
    --print: #3d5c50;
    position: relative;
    color: var(--ink);
    background: #f8f1dc;
    border: 0;
    border-radius: 3px;
    box-shadow:
        0 0 0 1px #cfc3a0,
        3px 3px 0 #efe6cb,
        3px 3px 0 1px #cfc3a0,
        6px 6px 0 #e8dec0,
        6px 6px 0 1px #c5b993,
        0 18px 26px -12px #0007;
}

.radio-log > div {
    border-color: var(--print);
}

.radio-log h2 {
    font-size: 14px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--print);
}

.radio-log table {
    border-collapse: collapse;
}

/* A line to write the search on, and the chosen order circled in pen. */
.log-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px 36px;
    padding: 12px 12px 14px;
    border-bottom: 1px solid var(--print);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--print);
}

.log-controls input {
    display: block;
    width: 100%;
    height: 40px;
    padding: 4px 2px 0;
    font: 19px Kalam, cursive;
    letter-spacing: 0;
    color: var(--ink);
    background: none;
    border: 0;
    border-bottom: 1.5px solid var(--print);
    border-radius: 0;
}

.log-controls input::placeholder {
    color: #75694a;
    opacity: 1;
}

.log-controls input:focus {
    outline: 0;
    border-bottom-color: var(--ink);
    box-shadow: 0 1.5px 0 var(--ink);
}

.log-sorts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 4px;
    margin-left: -12px;
}

.log-sorts button {
    min-height: 40px;
    padding: 4px 13px 0;
    font: 17px Kalam, cursive;
    letter-spacing: 0;
    color: var(--ink);
    border: 2px solid #0000;
    border-radius: 55% 45% 50% 50% / 60% 50% 55% 45%;
    cursor: pointer;
}

.log-sorts button:hover {
    background: #fff8;
}

.log-sorts button[aria-pressed="true"] {
    border-color: #b3341f;
}

.log-sorts button:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
}

/* Above the stamps, which would otherwise scroll over it. */
.radio-log thead {
    z-index: 1;
    background: #ece5c9;
    box-shadow: inset 0 -2px 0 var(--print);
}

.radio-log th {
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--print);
}

.radio-log th + th,
.radio-log td + td {
    border-left: 1px solid var(--rule);
}

.radio-log th:nth-child(2),
.radio-log td:nth-child(2) {
    border-left: 3px double #d0705f;
}

.radio-log tbody,
.radio-log tbody tr {
    background: none;
}

.radio-log tbody tr {
    border: 0;
    border-bottom: 1px solid var(--rule);
}

.radio-log tbody tr:hover {
    background: #fff8;
}

.radio-log tbody tr:has([aria-pressed="true"]) {
    background: linear-gradient(100deg, #ffe95c00, #ffe95cc0 1.5% 98%, #ffe95c00);
}

.radio-log td {
    padding-block: 7px;
    font-family: Kalam, cursive;
    font-size: 17px;
    line-height: 1.3;
    color: var(--ink);
}

.radio-log .qso-comments {
    min-width: 130px;
    font-size: 15px;
    overflow-wrap: anywhere;
}

.radio-log td div,
.radio-log td .text-gray-600 {
    color: inherit;
}

.radio-log td .text-xs {
    font-size: 14px;
}

.radio-log td button {
    font-size: 19px;
    font-weight: 700;
    color: inherit;
}

/* Parks get a rubber stamp. */
.radio-log td .bg-emerald-100 {
    padding: 0 6px;
    font: 700 11px/1.5 var(--font-sans, sans-serif);
    letter-spacing: 0.1em;
    color: #a5321f;
    background: none;
    border: 2px solid;
    border-radius: 3px;
    transform: rotate(-4deg);
}

.radio-log td [title^="Bearing"] {
    color: inherit;
    background: none;
    border: 1.5px solid;
}

@media (max-width: 899px) {
    .log-controls {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
