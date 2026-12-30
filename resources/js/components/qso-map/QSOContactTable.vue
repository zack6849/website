<template>
    <section class="min-w-0 border border-gray-200 bg-white">
        <div class="flex items-center justify-between border-b border-gray-200 px-3 py-2">
            <h2 class="text-base font-semibold text-gray-900">Logbook Contacts</h2>
            <span v-if="loading" class="text-sm text-gray-500">Loading...</span>
        </div>

        <slot name="controls" />

        <div class="qso-table-scroll relative overflow-auto">
            <table class="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead class="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                        <th scope="col" class="px-3 py-2 font-semibold">Date</th>
                        <th scope="col" class="px-3 py-2 font-semibold">Station</th>
                        <th scope="col" class="px-3 py-2 font-semibold"><button type="button" class="glossary-term" data-term="band">Band</button></th>
                        <th scope="col" class="px-3 py-2 font-semibold"><button type="button" class="glossary-term" data-term="mode">Mode</button></th>
                        <th scope="col" class="px-3 py-2 font-semibold"><button type="button" class="glossary-term" data-term="grid">Grid</button></th>
                        <th scope="col" class="px-3 py-2 font-semibold">Distance</th>
                        <th scope="col" class="px-3 py-2 font-semibold">Comments</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-100 bg-white">
                    <tr
                        v-for="(contact, index) in contacts"
                        :id="contactRowId(contact)"
                        :key="contactKey(contact, index)"
                        :class="rowClass(contact)"
                        class="cursor-pointer transition-colors hover:bg-brand-50"
                        @click="$emit('select', contact)"
                        @mouseenter="$emit('highlight', contact)"
                        @mouseleave="$emit('clear-highlight')"
                    >
                        <td class="whitespace-nowrap px-3 py-3">
                            <div class="text-gray-700" v-text="formatDate(contact.properties.qso_date)" />
                            <div class="text-xs text-gray-600" v-text="formatRelativeAge(contact.properties.age_days)" />
                        </td>
                        <td class="px-3 py-3">
                            <!-- Keyboard access to the row: activating it bubbles to the row's click. -->
                            <button
                                type="button"
                                class="cursor-pointer rounded font-semibold text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                                :aria-pressed="isSelected(contact)"
                                @focus="$emit('highlight', contact)"
                                @blur="$emit('clear-highlight')"
                                v-text="contact.properties.to_callsign"
                            />
                            <div class="text-xs text-gray-600" v-text="contact.properties.display_location || contact.properties.to_country" />
                            <div v-if="contact.properties.category === 'POTA'" class="mt-1 inline-block bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                POTA
                            </div>
                        </td>
                        <td class="whitespace-nowrap px-3 py-3 text-gray-700" v-text="contact.properties.band" />
                        <td class="whitespace-nowrap px-3 py-3 text-gray-700" v-text="contact.properties.mode" />
                        <td class="whitespace-nowrap px-3 py-3 text-gray-700" v-text="contact.properties.to_grid || '-'" />
                        <td class="whitespace-nowrap px-3 py-3 text-gray-700">
                            <div class="flex items-center gap-2">
                                <QSOBearing :contact="contact.properties" />
                                <span
                                    v-text="formatDistance(
                                        contact.properties.distance,
                                        contact.properties.bearing_cardinal,
                                        contact.properties.distance_estimated
                                    )"
                                />
                            </div>
                        </td>
                        <td class="qso-comments px-3 py-3 text-gray-700" v-text="contact.properties.comments" />
                    </tr>
                    <tr v-if="contacts.length === 0">
                        <td v-if="loading" colspan="7" class="px-3 py-6 text-center text-gray-500">
                            Loading contacts...
                        </td>
                        <td v-else-if="failed" colspan="7" role="alert" class="px-3 py-6 text-center text-red-700">
                            Contacts could not be loaded.
                            <button type="button" class="cursor-pointer underline" @click="$emit('retry')">Try again</button>
                        </td>
                        <td v-else colspan="7" class="px-3 py-6 text-center text-gray-500">
                            No contacts found.
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <slot v-if="hasResults" name="footer">
            <div class="border-t border-gray-200 px-3 py-2 text-right text-sm text-gray-600">
                <div class="font-semibold text-gray-900" v-text="summary" />
                <div v-if="isLimited" class="text-xs text-gray-500">
                    First <span v-text="limit" /> by <span v-text="sortLabel" />
                </div>
            </div>
        </slot>
    </section>
</template>

<script>
import {
    contactId, contactKey, contactRowId, formatDate, formatDistance, formatRelativeAge,
} from '../../support/qso-map/contacts.mjs';
import QSOBearing from './QSOBearing.vue';

export default {
    name: 'QSOContactTable',
    components: {QSOBearing},
    props: {
        contacts: {type: Array, required: true},
        selectedId: {type: String, default: null},
        loading: {type: Boolean, default: false},
        failed: {type: Boolean, default: false},
        // Matching contacts in the logbook, which may exceed the limit returned.
        total: {type: Number, required: true},
        limit: {type: Number, required: true},
        sortLabel: {type: String, required: true},
    },
    emits: ['select', 'highlight', 'clear-highlight', 'retry'],
    computed: {
        // False while there is nothing truthful to count.
        hasResults() {
            return this.contacts.length > 0 || (!this.loading && !this.failed);
        },
        isLimited() {
            return this.total > this.contacts.length;
        },
        summary() {
            const shown = this.contacts.length;
            return this.isLimited ? `Showing ${shown} of ${this.total} contacts` : `${shown} contacts`;
        },
    },
    methods: {
        contactKey,
        contactRowId,
        formatDate,
        formatDistance,
        formatRelativeAge,
        isSelected(contact) {
            return contactId(contact) === this.selectedId;
        },
        rowClass(contact) {
            return this.isSelected(contact) ? 'bg-amber-100' : 'bg-white';
        },
    },
};
</script>

<style>
.qso-table-scroll {
    max-height: 54vh;
}

@media (max-width: 1279px) {
    .qso-table-scroll {
        max-height: 60vh;
    }
}
</style>
