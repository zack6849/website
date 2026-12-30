<template>
    <dl v-if="stats.total > 0" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div v-for="card in cards" :key="card.label" class="min-w-0 border border-gray-200 bg-white px-3 py-2">
            <dt class="flex min-h-6 flex-wrap items-center justify-between gap-x-2 text-sm text-gray-500">
                <span v-text="card.label" />
                <span v-if="card.modes" role="group" aria-label="Show farthest contact by mode" class="flex">
                    <button
                        v-for="mode in card.modes"
                        :key="mode"
                        type="button"
                        class="min-h-6 cursor-pointer border-b-2 px-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand-700"
                        :class="modeClass(mode)"
                        :aria-pressed="mode === farthestMode"
                        @click="farthestMode = mode"
                        v-text="mode"
                    />
                </span>
            </dt>
            <dd class="flex flex-wrap items-center gap-x-2">
                <span class="text-xl font-semibold text-gray-900 sm:text-2xl" v-text="card.value" />
                <span v-if="card.contact" class="inline-flex items-center gap-1 text-sm text-gray-700">
                    <QSOBearing :contact="card.contact" />
                    <span aria-hidden="true" v-text="card.contact.bearing_cardinal" />
                </span>
            </dd>
            <dd class="text-sm text-gray-500" v-text="card.detail" />
        </div>
    </dl>
</template>

<script>
import {formatDay, formatDistance} from '../../support/qso-map/contacts.mjs';
import QSOBearing from './QSOBearing.vue';

function describe(callsign, place) {
    return [callsign, place].filter(Boolean).join(', ');
}

// To add a card, supply its data in LogbookStatsService and list it here.
export default {
    name: 'QSOMapStats',
    components: {QSOBearing},
    props: {
        // From LogbookStatsService::summary()
        stats: {type: Object, required: true},
    },
    data() {
        return {
            farthestMode: this.stats.farthest_by_mode[0]?.mode ?? null,
        };
    },
    computed: {
        farthest() {
            return this.stats.farthest_by_mode.find(contact => contact.mode === this.farthestMode);
        },
        cards() {
            const {total, regions, first_contact_year: firstYear, latest} = this.stats;
            const cards = [
                {label: 'Contacts', value: total.toLocaleString(), detail: `Since ${firstYear}`},
                {label: 'Countries & regions', value: regions.toLocaleString(), detail: 'Reached by radio'},
            ];
            if (this.farthest) {
                cards.push({
                    label: 'Farthest',
                    value: formatDistance(this.farthest.distance),
                    detail: describe(this.farthest.to_callsign, this.farthest.to_country),
                    contact: this.farthest,
                    modes: this.stats.farthest_by_mode.map(contact => contact.mode),
                });
            }
            if (latest) {
                cards.push({
                    label: 'Latest',
                    value: formatDay(latest.qso_date),
                    detail: describe(latest.to_callsign, latest.display_location),
                });
            }
            return cards;
        },
    },
    methods: {
        modeClass(mode) {
            return mode === this.farthestMode
                ? 'border-brand-700 text-brand-700'
                : 'border-transparent text-gray-500 hover:text-gray-900';
        },
    },
};
</script>
