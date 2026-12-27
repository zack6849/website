<x-base-page vue="true" title="Photos" noheader="true">
    <div class="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
            <h1 class="text-3xl font-semibold tracking-tight text-gray-900">Photos</h1>
            <p class="mt-2 text-gray-600">Once in a blue moon I enjoy going out and taking photos. Here's what I've got so far.</p>
        </div>
        <a class="btn-primary inline-flex shrink-0 items-center gap-2 bg-brand-700 font-semibold hover:bg-brand-900" target="_blank" rel="noopener noreferrer" href="https://www.flickr.com/photos/zack6849/">
            <i class="fab fa-flickr" aria-hidden="true"></i> View on Flickr
        </a>
    </div>
    <div class="pb-5">
        <photo-gallery
            api_key="{{config('services.flickr.api_key')}}"
            user_id="{{config('services.flickr.gallery_uid')}}"
        />
    </div>
</x-base-page>
