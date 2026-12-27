<template>
    <figure>
        <a
            :href="flickrUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="block overflow-hidden rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
            <img
                class="h-auto w-full"
                :src="info.url_m"
                :srcset="srcset"
                sizes="(min-width: 1280px) 292px, (min-width: 1024px) 33vw, 50vw"
                :width="info.width_m"
                :height="info.height_m"
                :alt="caption || 'Untitled photo'"
                loading="lazy"
                decoding="async"
            >
        </a>
        <figcaption v-if="caption" class="mt-1.5 text-sm text-gray-600">{{ caption }}</figcaption>
    </figure>
</template>

<script>
import { photoCaption, photoSrcset } from '../support/photos.mjs';

export default {
    name: 'PhotoComponent',
    props: {
        info: {
            type: Object,
            required: true
        }
    },
    computed: {
        caption() {
            return photoCaption(this.info.title);
        },
        srcset() {
            return photoSrcset(this.info) || null;
        },
        flickrUrl() {
            return `https://www.flickr.com/photos/${this.info.owner}/${this.info.id}`;
        },
    },
}
</script>
