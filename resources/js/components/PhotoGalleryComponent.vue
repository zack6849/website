<template>
    <div class="photo-gallery-container">
        <p v-if="status === 'loading'" role="status" class="py-8 text-gray-600">Loading photos&hellip;</p>

        <div v-else-if="status === 'error'" role="alert" class="py-8 text-gray-600">
            <p>Photos couldn't be loaded right now.</p>
            <button type="button" class="btn-primary mt-4 bg-brand-700 hover:bg-brand-900" @click="loadPhotos">Try again</button>
        </div>

        <p v-else-if="!largePhotos.length" class="py-8 text-gray-600">No photos to show yet.</p>

        <!-- Every photo is laid out up front; the browser only downloads images as they get close to view. -->
        <div v-else class="photo-gallery flex items-start gap-2 sm:gap-4">
            <div v-for="(column, index) in columns" :key="index" class="flex min-w-0 flex-1 flex-col gap-4 sm:gap-6">
                <photo-component v-for="photo in column" :key="photo.id" :info="photo" />
            </div>
        </div>
    </div>
</template>

<script>
import axios from '../bootstrap';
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
    props: ['api_key', 'user_id'],
    mounted() {
        fourColumns.addEventListener('change', this.updateColumnCount);
        threeColumns.addEventListener('change', this.updateColumnCount);
        this.loadPhotos();
    },
    beforeUnmount() {
        fourColumns.removeEventListener('change', this.updateColumnCount);
        threeColumns.removeEventListener('change', this.updateColumnCount);
    },
    data() {
        return {
            photos: [],
            status: 'loading',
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
        async loadPhotos() {
            this.status = 'loading';

            try {
                const response = await axios.get('https://www.flickr.com/services/rest/', {
                    params: {
                        method: 'flickr.people.getPhotos',
                        content_type: 1,
                        extras: 'url_l,url_m,url_z,url_c',
                        per_page: 500, // Flickr's maximum
                        format: 'json',
                        nojsoncallback: 1,
                        user_id: this.user_id,
                        api_key: this.api_key,
                    },
                    transformRequest: [(data, headers) => {
                        delete headers['X-CSRF-TOKEN'];
                        delete headers['X-Requested-With'];
                        return data;
                    }],
                });

                // Flickr reports failures with a 200 response and stat "fail".
                if (response.data.stat !== 'ok') {
                    throw new Error(response.data.message);
                }

                this.photos = response.data.photos.photo;
                this.status = 'ready';
            } catch {
                this.status = 'error';
            }
        }
    }
}
</script>
