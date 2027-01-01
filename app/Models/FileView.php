<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One visit to an uploaded file's link. Images opened or embedded straight from
 * the CDN never reach the site, so they are not recorded. Views are deleted after
 * RETENTION_DAYS, as they hold personal data.
 *
 * @property int $id
 * @property int $file_id
 * @property string|null $ip
 * @property string|null $user_agent
 * @property string|null $referrer  only the site's name, e.g. www.reddit.com
 * @property bool $is_bot
 * @property Carbon $viewed_at
 */
class FileView extends Model
{
    use MassPrunable;

    public const int RETENTION_DAYS = 90;

    public $timestamps = false;

    protected $fillable = ['ip', 'user_agent', 'referrer', 'is_bot', 'viewed_at'];

    protected $casts = [
        'is_bot' => 'boolean',
        'viewed_at' => 'datetime',
    ];

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }

    /** What model:prune deletes; scheduled in routes/console.php. */
    public function prunable(): Builder
    {
        return static::query()->where('viewed_at', '<', now()->subDays(self::RETENTION_DAYS));
    }

    public function scopeByPeople(Builder $builder): Builder
    {
        return $builder->where('is_bot', false);
    }
}
