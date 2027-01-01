<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\Files\RecordFileViewJob;
use App\Models\File;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

// Laravel's own: the Swoole extension in Sail replaces the global defer() with another.
use function Illuminate\Support\defer;

class FileViewService
{
    private const int MAX_HEADER_LENGTH = 1000;
    private const int TOP_REFERRERS = 10;
    private const int SECONDS_BETWEEN_VIEWS = 60;
    private const int MAX_DAILY_VIEWS_PER_ADDRESS = 300;

    /** Most automated clients name themselves or link to a page about themselves. Cubot is a phone. */
    private const string BOT_PATTERN = '~(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|embed|headless|curl|wget|python|go-http|https?://~i';

    /**
     * Queues a visit to be recorded, except by the file's owner or by someone over the
     * limits. All of it happens after the response, so it never delays the file or
     * keeps the visitor from it; failures are reported.
     *
     * Not dispatchAfterResponse(), which would run the job here instead of queueing it.
     */
    public function record(File $file, Request $request): void
    {
        if (! $request->isMethod('GET') || $request->user()?->id === $file->user_id) {
            return;
        }

        $job = new RecordFileViewJob(
            file: $file,
            ip: (string) $request->ip(),
            userAgent: $this->clean($request->userAgent()),
            referrer: $this->referringSite($request),
            isBot: $this->isBot($request->userAgent()),
            viewedAt: now()->toImmutable(),
        );

        defer(function () use ($file, $job): void {
            if ($this->isWithinLimits($file, $job->ip)) {
                dispatch($job);
            }
        });
    }

    /**
     * Anyone can open a link, so without limits a script could inflate the counts
     * or fill the queue and database.
     */
    private function isWithinLimits(File $file, string $ip): bool
    {
        return RateLimiter::attempt("file-view:$file->id:$ip", 1, fn (): bool => true, self::SECONDS_BETWEEN_VIEWS)
            && RateLimiter::attempt("file-views:$ip", self::MAX_DAILY_VIEWS_PER_ADDRESS, fn (): bool => true, 86400);
    }

    /**
     * Covers the views still kept; see FileView::RETENTION_DAYS.
     *
     * @return array{
     *     views: int,
     *     visitors: int,
     *     last_30_days: int,
     *     bots: int,
     *     referrers: Collection<string, int>,
     * }
     */
    public function stats(File $file): array
    {
        $views = $file->views()->byPeople();

        return [
            'views' => (clone $views)->count(),
            // By address, so people sharing a connection count as one.
            'visitors' => (clone $views)->distinct()->count('ip'),
            'last_30_days' => (clone $views)->where('viewed_at', '>=', now()->subDays(30))->count(),
            'bots' => $file->views()->where('is_bot', true)->count(),
            'referrers' => (clone $views)
                ->whereNotNull('referrer')
                ->selectRaw('referrer, count(*) as views')
                ->groupBy('referrer')
                ->orderByDesc('views')
                ->limit(self::TOP_REFERRERS)
                ->pluck('views', 'referrer'),
        ];
    }

    private function isBot(?string $userAgent): bool
    {
        return blank($userAgent) || preg_match(self::BOT_PATTERN, $userAgent) === 1;
    }

    /** Only the site, as the rest of an address can hold private details. */
    private function referringSite(Request $request): ?string
    {
        $host = parse_url((string) $request->headers->get('Referer'), PHP_URL_HOST);

        return $this->clean(is_string($host) ? strtolower($host) : null);
    }

    /** Visitors can send anything, including bytes the database would refuse. */
    private function clean(?string $value): ?string
    {
        return blank($value) ? null : Str::limit(mb_scrub($value), self::MAX_HEADER_LENGTH, '');
    }
}
