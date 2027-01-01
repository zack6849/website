<template>
    <!-- Pulled up towards the page title, which the shared layout spaces for denser pages. -->
    <div class="-mt-5">
        <p class="text-lg leading-snug text-gray-900 sm:text-xl">
            One of my hobbies is <a target="_blank" rel="noopener noreferrer" href="https://en.wikipedia.org/wiki/Amateur_radio" class="text-brand-700 underline hover:text-brand-900">Ham Radio</a>.
        </p>
        <p class="mt-1 max-w-prose text-base text-gray-600">
            This logbook shows stations and parks I have contacted, with a map view for each contact.
        </p>
        <p v-if="lastImportedAt" class="mt-2 text-xs text-gray-500" v-text="importSummary" />
    </div>
</template>

<script>
import RelativeUTCTime from '../../support/RelativeUTCTime';

// The words at the top of both versions of the page.
export default {
    name: 'QSOPageIntro',
    props: {
        // UTC, or null when unknown.
        lastImportedAt: {type: String, default: null},
    },
    computed: {
        importSummary() {
            return RelativeUTCTime.format(this.lastImportedAt);
        },
    },
};
</script>
