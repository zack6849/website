<?php

declare(strict_types=1);

namespace App\Jobs\Files;

use App\Models\File;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Saves one view of a file. It has a queue of its own, so that a flood of views
 * cannot hold up the site's other jobs, and only one view per visitor and file can
 * wait in it at a time.
 */
class RecordFileViewJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public const string QUEUE = 'file-views';

    public int $tries = 3;

    public int $backoff = 30;

    /** Frees the visitor's place after an hour if a worker dies with it. */
    public int $uniqueFor = 3600;

    /** The file may be deleted while its views wait. */
    public bool $deleteWhenMissingModels = true;

    public function __construct(
        public File $file,
        public string $ip,
        public ?string $userAgent,
        public ?string $referrer,
        public bool $isBot,
        public CarbonImmutable $viewedAt,
    ) {
        $this->onQueue(self::QUEUE);
    }

    public function uniqueId(): string
    {
        return "{$this->file->id}:{$this->ip}";
    }

    public function handle(): void
    {
        $this->file->views()->create([
            'ip' => $this->ip,
            'user_agent' => $this->userAgent,
            'referrer' => $this->referrer,
            'is_bot' => $this->isBot,
            'viewed_at' => $this->viewedAt,
        ]);
    }
}
