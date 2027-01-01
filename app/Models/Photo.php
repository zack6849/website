<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A copy of a public Flickr photo's details, kept up to date by photos:import.
 * The images themselves are still served by Flickr.
 *
 * @property int $id
 * @property string $flickr_id
 * @property string $owner
 * @property string $title
 * @property array<string, string|int> $sizes
 * @property int $position
 */
class Photo extends Model
{
    protected $fillable = ['flickr_id', 'owner', 'title', 'sizes', 'position'];

    protected $casts = [
        'sizes' => 'array',
        'position' => 'integer',
    ];

    /**
     * In the shape Flickr uses, which the gallery expects.
     *
     * @return array<string, string|int>
     */
    public function toGalleryItem(): array
    {
        return [
            'id' => $this->flickr_id,
            'owner' => $this->owner,
            'title' => $this->title,
            ...$this->sizes,
        ];
    }
}
