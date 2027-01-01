<template>
    <!-- Takes the table's other props and events too: they fall through to it. -->
    <QSOContactTable ref="table" class="radio-log" :contacts="shown" :selected-id="selectedId">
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
        <template #footer>
            <nav class="log-pages" aria-label="Logbook pages">
                <span role="status" v-text="summary" />
                <div v-if="pageCount > 1">
                    <button type="button" :disabled="page === 1" @click="turnTo(1)">First</button>
                    <button type="button" :disabled="page === 1" @click="turnTo(page - 1)">Previous</button>
                    <span>Page {{ page }} of {{ pageCount }}</span>
                    <button type="button" :disabled="page === pageCount" @click="turnTo(page + 1)">Next</button>
                    <button type="button" :disabled="page === pageCount" @click="turnTo(pageCount)">Last</button>
                </div>
            </nav>
        </template>
    </QSOContactTable>
</template>

<script>
import {contactId} from '../../support/qso-map/contacts.mjs';
import {SORT_OPTIONS} from '../../support/qso-map/filters.mjs';
import QSOContactTable from '../qso-map/QSOContactTable.vue';

const PAGE_SIZE = 50;

// The contacts table as a paper logbook, with its own search and sort. It is split
// into pages, and turns to the selected contact's.
export default {
    name: 'RadioLogbook',
    components: {QSOContactTable},
    props: {
        filters: {type: Object, required: true},
        // Every matching contact, in order.
        contacts: {type: Array, required: true},
        selectedId: {type: String, default: null},
    },
    emits: ['update:filters'],
    data() {
        return {sortOptions: SORT_OPTIONS, page: 1};
    },
    created() {
        // Whether the next results come from this logbook's own controls.
        this.isReordered = false;
    },
    computed: {
        pageCount() {
            return Math.max(1, Math.ceil(this.contacts.length / PAGE_SIZE));
        },
        shown() {
            return this.contacts.slice((this.page - 1) * PAGE_SIZE, this.page * PAGE_SIZE);
        },
        summary() {
            const total = this.contacts.length;
            const first = (this.page - 1) * PAGE_SIZE + 1;
            if (this.pageCount === 1) return `${total} ${total === 1 ? 'contact' : 'contacts'}`;
            return `${first}–${first + this.shown.length - 1} of ${total.toLocaleString('en-US')} contacts`;
        },
        search: {
            get() { return this.filters.search; },
            set(search) { this.update({search}); },
        },
    },
    watch: {
        // Searching and sorting start from the top; the radio's switches keep to its contact.
        contacts() {
            this.page = 1;
            if (!this.isReordered) this.turnToSelected();
            this.isReordered = false;
        },
        selectedId() { this.turnToSelected(); },
    },
    methods: {
        turnTo(page) {
            this.page = page;
            this.$refs.table?.$el.querySelector('.qso-table-scroll')?.scrollTo(0, 0);
        },
        turnToSelected() {
            const index = this.contacts.findIndex(contact => contactId(contact) === this.selectedId);
            if (index !== -1) this.page = Math.floor(index / PAGE_SIZE) + 1;
        },
        update(changes) {
            this.isReordered = true;
            this.$emit('update:filters', {...this.filters, ...changes});
        },
    },
};
</script>

<style>
/* A plain ruled ledger. */
.radio-log {
    --ink: #26251f;
    --rule: #a9c4bd;
    --print: #3d5c50;
    position: relative;
    font-family: Arial, Helvetica, sans-serif;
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
    font-size: 16px;
    font-weight: 700;
    color: var(--print);
}

.radio-log table {
    border-collapse: collapse;
}

.log-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px 36px;
    padding: 12px 12px 14px;
    border-bottom: 1px solid var(--print);
    font-size: 13px;
    color: var(--print);
}

.log-controls input {
    display: block;
    width: 100%;
    height: 40px;
    padding: 0 2px;
    font-size: 16px;
    color: var(--ink);
    background: none;
    border: 0;
    border-bottom: 1px solid var(--print);
    border-radius: 0;
}

.log-controls input::placeholder {
    color: #75694a;
    opacity: 1;
}

.log-controls input:focus {
    outline: 0;
    border-bottom-color: var(--ink);
    box-shadow: 0 1px 0 var(--ink);
}

.log-sorts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 20px;
}

.log-sorts button {
    min-height: 40px;
    font-size: 14px;
    color: var(--ink);
    text-underline-offset: 5px;
    cursor: pointer;
}

.log-sorts button:hover {
    text-decoration: underline;
}

.log-sorts button[aria-pressed="true"] {
    font-weight: 700;
    text-decoration: underline 2px;
}

.log-sorts button:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
}

.log-pages,
.log-pages > div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 18px;
}

.log-pages {
    justify-content: space-between;
    min-height: 48px;
    padding: 4px 12px;
    border-top: 1px solid var(--print);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
}

.log-pages button {
    min-height: 40px;
    text-decoration: underline;
    text-underline-offset: 4px;
    cursor: pointer;
}

.log-pages button:disabled {
    color: #75694a;
    text-decoration: none;
    cursor: default;
}

.log-pages button:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
}

/* Above the bearing arrows, which would otherwise scroll over it. */
.radio-log thead {
    z-index: 1;
    background: #ece5c9;
    box-shadow: inset 0 -2px 0 var(--print);
}

.radio-log th {
    font-size: 13px;
    text-transform: none;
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
    background: #f3e3a0;
}

.radio-log td {
    padding-block: 7px;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
    color: var(--ink);
}

.radio-log .qso-comments {
    min-width: 130px;
    overflow-wrap: anywhere;
}

.radio-log td div,
.radio-log td .text-gray-600 {
    color: inherit;
}

.radio-log td .text-xs {
    font-size: 12px;
}

.radio-log td button {
    font-size: 15px;
    font-weight: 700;
    color: inherit;
}

.radio-log td .bg-emerald-100 {
    margin-top: 0;
    padding: 0;
    color: #9c3322;
    background: none;
}

.radio-log td [title^="Bearing"] {
    color: inherit;
    background: none;
    border: 1px solid;
}

@media (max-width: 899px) {
    .log-controls {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
