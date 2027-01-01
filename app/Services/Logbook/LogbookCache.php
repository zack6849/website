<?php

declare(strict_types=1);

namespace App\Services\Logbook;

use App\Models\LogbookEntry;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * Single owner of the logbook cache keys so callers never touch raw
 * Cache facade keys directly (mirrors Backgrounds\BackgroundSelectionCache).
 */
class LogbookCache
{
    private const string ENTRIES_KEY = 'logbook';
    private const string PUBLIC_CONTACTS_KEY = 'logbook:public_contacts';
    private const string SUMMARY_KEY = 'logbook:summary';
    private const string BREAKDOWN_KEY = 'logbook:breakdown';
    private const string LAST_IMPORTED_AT_KEY = 'logbook:last_imported_at';

    /**
     * Cache fetched logbook records for slightly under a day, so a same-time
     * daily run never finds yesterday's cache entry still valid due to
     * run-time drift.
     */
    public function rememberEntries(callable $resolver): array
    {
        return Cache::remember(self::ENTRIES_KEY, now()->addHours(23), $resolver);
    }

    public function forgetEntries(): void
    {
        Cache::forget(self::ENTRIES_KEY);
    }

    public function rememberPublicContacts(callable $resolver): array
    {
        return $this->rememberWhileUnchanged(self::PUBLIC_CONTACTS_KEY, $resolver);
    }

    public function rememberSummary(callable $resolver): array
    {
        return $this->rememberWhileUnchanged(self::SUMMARY_KEY, $resolver);
    }

    public function rememberBreakdown(callable $resolver): array
    {
        return $this->rememberWhileUnchanged(self::BREAKDOWN_KEY, $resolver);
    }

    public function recordImportCompleted(): void
    {
        Cache::forever(self::LAST_IMPORTED_AT_KEY, now()->timestamp);
    }

    public function lastImportedAt(): ?Carbon
    {
        $timestamp = Cache::get(self::LAST_IMPORTED_AT_KEY);

        if (! is_numeric($timestamp)) {
            return null;
        }

        return Carbon::createFromTimestamp((int) $timestamp, 'UTC');
    }

    /** As the radio page's scripts expect it. */
    public function lastImportedAtIso(): ?string
    {
        return $this->lastImportedAt()?->utc()->toIso8601String();
    }

    /**
     * One entry, replaced when the public contacts change, so that outdated
     * copies do not pile up or outlive a contact being hidden.
     */
    private function rememberWhileUnchanged(string $key, callable $resolver): array
    {
        $fingerprint = $this->publicContactsFingerprint();
        $cached = Cache::get($key);

        if (is_array($cached) && $cached['fingerprint'] === $fingerprint) {
            return $cached['value'];
        }

        $value = $resolver();
        Cache::put($key, compact('fingerprint', 'value'), now()->addDay());

        return $value;
    }

    /**
     * Changes whenever a public contact is imported, edited, hidden or shown.
     * Also daily, for the contacts' ages.
     */
    private function publicContactsFingerprint(): string
    {
        $contacts = LogbookEntry::query()
            ->onPublicMap()
            ->toBase()
            ->selectRaw('count(*) as total, sum(id) as id_sum, max(updated_at) as updated_at')
            ->first();

        return implode('|', [
            now()->toDateString(),
            $contacts->total,
            $contacts->id_sum,
            $contacts->updated_at,
            $this->lastImportedAt()?->timestamp,
        ]);
    }
}
