<template>
    <div class="photo-gallery-container">
        <p v-if="!largePhotos.length" class="py-8 text-gray-600">No photos to show yet.</p>

        <!-- Every photo is laid out up front; the browser only downloads images as they get close to view. -->
        <div v-else class="photo-gallery flex items-start gap-2 sm:gap-4">
            <div v-for="(column, index) in columns" :key="index" class="flex min-w-0 flex-1 flex-col gap-4 sm:gap-6">
                <photo-component v-for="photo in column" :key="photo.id" :info="photo" />
            </div>
        </div>
    </div>
</template>

<script>
import PhotoComponent from "./PhotoComponent.vue";
import { isLargeEnough, masonryColumns } from '../support/photos.mjs';

// Matches Tailwind's xl and lg breakpoints.
const fourColumns = window.matchMedia('(min-width: 80rem)');
const threeColumns = window.matchMedia('(min-width: 64rem)');

const currentColumnCount = () => {
    if (fourColumns.matches) {
        return 4;
    }

    return threeColumns.matches ? 3 : 2;
};

export default {
    name: 'PhotoGalleryComponent',
    components: {
        PhotoComponent,
    },
    props: {
        // From Photo::toGalleryItem(), newest first.
        photos: { type: Array, required: true },
    },
    mounted() {
        fourColumns.addEventListener('change', this.updateColumnCount);
        threeColumns.addEventListener('change', this.updateColumnCount);
    },
    beforeUnmount() {
        fourColumns.removeEventListener('change', this.updateColumnCount);
        threeColumns.removeEventListener('change', this.updateColumnCount);
    },
    data() {
        return {
            columnCount: currentColumnCount(),
        };
    },
    computed: {
        largePhotos() {
            return this.photos.filter(isLargeEnough);
        },
        columns() {
            return masonryColumns(this.largePhotos, this.columnCount);
        },
    },
    methods: {
        updateColumnCount() {
            this.columnCount = currentColumnCount();
        },
    },
}
</script>
