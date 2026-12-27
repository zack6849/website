const MIN_LONGEST_SIDE = 1024;
const CAMERA_FILENAME = /^(LRM_EXPORT|DSC|IMG)[_\d]+$/i;

// Flickr caps the longest side of its "large" size at 1024, so portraits only reach it by height.
export const isLargeEnough = (photo) => (
    Math.max(Number(photo.width_l) || 0, Number(photo.height_l) || 0) >= MIN_LONGEST_SIDE
);

// Untitled uploads keep the camera's filename as their title, which isn't worth showing.
export const photoCaption = (title = '') => {
    const trimmed = title.trim();

    return CAMERA_FILENAME.test(trimmed) ? '' : trimmed;
};

export const photoSrcset = (photo) => ['m', 'z', 'c']
    .filter((size) => photo[`url_${size}`] && photo[`width_${size}`])
    .map((size) => `${photo[`url_${size}`]} ${photo[`width_${size}`]}w`)
    .join(', ');

// Approximate heights as a fraction of the column width, used only to balance columns.
const GAP_HEIGHT = 0.08;
const CAPTION_HEIGHT = 0.1;

const relativeHeight = (photo) => {
    const imageHeight = Number(photo.height_m) / Number(photo.width_m) || 1;
    const captionHeight = photoCaption(photo.title) ? CAPTION_HEIGHT : 0;

    return imageHeight + captionHeight + GAP_HEIGHT;
};

// Puts each photo, in order, in the shortest column so far.
export const masonryColumns = (photos, columnCount) => {
    const columns = Array.from({ length: columnCount }, () => ({ height: 0, photos: [] }));

    photos.forEach((photo) => {
        const shortest = columns.reduce((best, column) => (column.height < best.height ? column : best));

        shortest.photos.push(photo);
        shortest.height += relativeHeight(photo);
    });

    return columns.map((column) => column.photos);
};
