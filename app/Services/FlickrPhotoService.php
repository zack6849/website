<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\FlickrAPIException;
use App\Models\Photo;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class FlickrPhotoService
{
    private const string API_URL = 'https://www.flickr.com/services/rest/';

    /** Flickr's maximum. */
    private const int PHOTOS_PER_PAGE = 500;

    private const array SIZE_FIELDS = [
        'url_m', 'width_m', 'height_m',
        'url_z', 'width_z', 'height_z',
        'url_c', 'width_c', 'height_c',
        'url_l', 'width_l', 'height_l',
    ];

    /**
     * Makes the photos table match Flickr, dropping photos that are no longer
     * public there. Nothing changes unless the whole list could be fetched.
     *
     * @return int how many photos there are
     *
     * @throws FlickrAPIException
     * @throws ConnectionException
     * @throws RequestException
     */
    public function import(): int
    {
        $photos = $this->fetchPublicPhotos();

        DB::transaction(function () use ($photos): void {
            Photo::query()->whereNotIn('flickr_id', array_keys($photos))->delete();

            foreach (array_values($photos) as $position => $photo) {
                Photo::query()->updateOrCreate(['flickr_id' => $photo['id']], [
                    'owner' => $photo['owner'],
                    'title' => $photo['title'] ?? '',
                    'sizes' => Arr::only($photo, self::SIZE_FIELDS),
                    'position' => $position,
                ]);
            }
        });

        return count($photos);
    }

    /**
     * @return array<string, array<string, mixed>> by Flickr id, as a photo can move to
     *   the next page, and so be listed twice, when one is uploaded in between
     */
    private function fetchPublicPhotos(): array
    {
        $photos = [];
        $page = 1;

        do {
            $result = $this->fetchPage($page);
            foreach ($result['photo'] as $photo) {
                $photos[$photo['id']] = $photo;
            }
            $page++;
        } while ($page <= $result['pages']);

        return $photos;
    }

    /**
     * @return array{pages: int, photo: list<array<string, mixed>>}
     */
    private function fetchPage(int $page): array
    {
        // Posted, because connection errors are logged with the URL, which must not hold the key.
        $response = Http::asForm()->timeout(15)->connectTimeout(5)->post(self::API_URL, [
            'method' => 'flickr.people.getPhotos',
            'api_key' => config('services.flickr.api_key'),
            'user_id' => config('services.flickr.gallery_uid'),
            'content_type' => 1, // photos, not screenshots
            'extras' => 'url_m,url_z,url_c,url_l',
            'per_page' => self::PHOTOS_PER_PAGE,
            'page' => $page,
            'format' => 'json',
            'nojsoncallback' => 1,
        ])->throw();

        // Flickr reports failures with a 200 response and stat "fail".
        if ($response->json('stat') !== 'ok') {
            throw new FlickrAPIException('Flickr photo fetch failed: ' . $response->json('message', 'unexpected response'));
        }

        return $response->json('photos');
    }
}
