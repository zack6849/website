<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\FlickrPhotoService;
use Illuminate\Console\Command;

class FlickrPhotoImport extends Command
{
    protected $signature = 'photos:import';

    protected $description = 'Copy the list of public photos from Flickr for the photo gallery';

    public function handle(FlickrPhotoService $flickrPhotos): int
    {
        $count = $flickrPhotos->import();
        $this->info("Imported $count photos from Flickr");

        return self::SUCCESS;
    }
}
