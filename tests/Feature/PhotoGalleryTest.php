<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Exceptions\FlickrAPIException;
use App\Models\Photo;
use App\Services\FlickrPhotoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class PhotoGalleryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.flickr.api_key' => 'secret-flickr-key', 'services.flickr.gallery_uid' => 'me']);
        Http::preventStrayRequests();
    }

    #[Test]
    public function importingMatchesFlickrAcrossPagesAndDropsPhotosThatAreGone(): void
    {
        $this->storePhoto('gone', 0);
        $this->storePhoto('2', 1);
        Http::fake(fn (Request $request) => Http::response([
            'stat' => 'ok',
            'photos' => [
                'pages' => 2,
                'photo' => $request['page'] === 1
                    ? [$this->flickrPhoto('1', 'First'), $this->flickrPhoto('2', 'Renamed')]
                    : [$this->flickrPhoto('2', 'Renamed'), $this->flickrPhoto('3', 'Third')],
            ],
        ]));

        $this->artisan('photos:import')->expectsOutput('Imported 3 photos from Flickr')->assertSuccessful();

        $photos = Photo::query()->orderBy('position')->get();
        $this->assertSame(['1', '2', '3'], $photos->pluck('flickr_id')->all());
        $this->assertSame('Renamed', $photos[1]->title);
        $this->assertSame(
            ['url_m' => 'https://live.staticflickr.com/1_m.jpg', 'width_m' => 500, 'height_m' => 333],
            $photos[0]->sizes,
        );
        Http::assertSent(fn (Request $request): bool => ! str_contains($request->url(), 'secret-flickr-key'));
    }

    #[Test]
    public function aFailedImportKeepsTheStoredPhotos(): void
    {
        $this->storePhoto('1', 0);
        Http::fake(fn (Request $request) => Http::response($request['page'] === 1
            ? ['stat' => 'ok', 'photos' => ['pages' => 2, 'photo' => [$this->flickrPhoto('2', 'New')]]]
            : ['stat' => 'fail', 'message' => 'Service currently unavailable']));

        try {
            app(FlickrPhotoService::class)->import();
            $this->fail('The import should have failed.');
        } catch (FlickrAPIException $exception) {
            $this->assertStringContainsString('Service currently unavailable', $exception->getMessage());
        }

        $this->assertSame(['1'], Photo::query()->pluck('flickr_id')->all());
    }

    #[Test]
    public function thePageIncludesThePhotosInOrderAndNotTheApiKey(): void
    {
        $this->storePhoto('2', 1);
        $this->storePhoto('1', 0);

        $this->get(route('photos'))
            ->assertOk()
            ->assertViewHas('photos', fn ($photos): bool => $photos->pluck('id')->all() === ['1', '2']
                && $photos[0]['url_m'] === 'https://live.staticflickr.com/1_m.jpg')
            ->assertSee('1_m.jpg')
            ->assertDontSee('secret-flickr-key');
    }

    private function storePhoto(string $flickrId, int $position): void
    {
        Photo::query()->create([
            'flickr_id' => $flickrId,
            'owner' => 'me',
            'title' => "Photo $flickrId",
            'sizes' => ['url_m' => "https://live.staticflickr.com/{$flickrId}_m.jpg", 'width_m' => 500, 'height_m' => 333],
            'position' => $position,
        ]);
    }

    private function flickrPhoto(string $id, string $title): array
    {
        return [
            'id' => $id,
            'owner' => 'me',
            'title' => $title,
            'secret' => 'unused',
            'url_m' => "https://live.staticflickr.com/{$id}_m.jpg",
            'width_m' => 500,
            'height_m' => 333,
        ];
    }
}
