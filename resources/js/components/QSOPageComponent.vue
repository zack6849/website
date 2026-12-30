<template>
    <div>
        <!-- Deferred because the header is mounted by the same app, after this. -->
        <Teleport defer to="#radio-view-toggle">
            <button
                type="button"
                role="switch"
                :aria-checked="isRetro"
                class="group inline-flex min-h-11 cursor-pointer items-center gap-2 rounded px-1 text-sm font-semibold text-gray-700 focus-visible:outline-2 focus-visible:outline-brand-700"
                @click="toggle"
            >
                Retro
                <span class="flex h-6 w-11 rounded-full bg-gray-400 p-0.5 transition-colors group-aria-checked:bg-brand-700" aria-hidden="true">
                    <span class="size-5 rounded-full bg-white shadow transition-transform group-aria-checked:translate-x-5" />
                </span>
            </button>
        </Teleport>

        <QSORadio v-if="isRetro" ref="page" v-bind="{...$attrs, ...carried}" :breakdown="breakdown" />
        <QSOMap v-else ref="page" v-bind="{...$attrs, ...carried}" />
    </div>
</template>

<script>
import {createIsland} from '../support/islands.mjs';
import {CLASSIC, initialView, RETRO, saveView} from '../support/qso-map/pageView.mjs';

// Switches between the two versions of the radio page. Each loads only when
// shown, and takes the same props.
export default {
    name: 'QSOPageComponent',
    components: {
        QSOMap: createIsland(() => import('./QSOMapComponent.vue'), 'Radio map'),
        QSORadio: createIsland(() => import('./QSORadioComponent.vue'), 'Radio'),
    },
    inheritAttrs: false,
    props: {
        // From LogbookStatsService::breakdown(); only the radio shows it.
        breakdown: {type: Array, required: true},
    },
    data() {
        return {view: initialView(), carried: {}};
    },
    computed: {
        isRetro() {
            return this.view === RETRO;
        },
    },
    methods: {
        toggle() {
            // Absent if that version is still loading or failed to load.
            const {filters, selectedContactId} = this.$refs.page ?? {};
            if (filters) this.carried = {initialFilters: {...filters}, initialContactId: selectedContactId};
            this.view = this.isRetro ? CLASSIC : RETRO;
            saveView(this.view);
        },
    },
};
</script>
