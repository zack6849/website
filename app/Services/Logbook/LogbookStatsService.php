<?php

declare(strict_types=1);

namespace App\Services\Logbook;

use App\Enums\LogbookModeGroup;
use App\Http\Resources\LogbookEntryResource;
use App\Models\LogbookEntry;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;

/**
 * Headline numbers for the radio page: summary() for the plain version's cards
 * and breakdown() for the retro version's counter. They cover every contact the
 * public can see on the map, whatever filters are applied there.
 */
class LogbookStatsService
{
    /** Stands for every band or mode, as in the page's filters. */
    private const string ALL = 'All';

    private const array CONTACT_FIELDS = [
        'to_callsign', 'to_country', 'display_location', 'mode', 'distance', 'qso_date',
        'bearing_degrees', 'bearing_cardinal',
    ];

    /**
     * @return array{
     *     total: int,
     *     regions: int,
     *     first_contact_year: int|null,
     *     farthest_by_mode: list<array<string, mixed>>,
     *     latest: array<string, mixed>|null,
     * }
     */
    public function summary(): array
    {
        $firstContactAt = LogbookEntry::query()->onPublicMap()->min('created_at');

        return [
            'total' => LogbookEntry::query()->onPublicMap()->count(),
            'regions' => $this->regionCount(),
            'first_contact_year' => $firstContactAt === null ? null : (int) substr((string) $firstContactAt, 0, 4),
            'farthest_by_mode' => $this->farthestByMode(),
            'latest' => $this->contact(
                LogbookEntry::query()->onPublicMap()->orderByDesc('created_at')->orderByDesc('id')->first(),
            ),
        ];
    }

    /**
     * The same totals for every band and mode worked, and for "All" of either.
     *
     * @return list<array{
     *     band: string,
     *     mode: string,
     *     total: int,
     *     regions: int,
     *     farthest: array{mode: string, distance: int, to_country: string|null}|null,
     * }>
     */
    public function breakdown(): array
    {
        $contacts = LogbookEntry::query()
            ->onPublicMap()
            ->leftJoin('callsigns', 'callsigns.id', '=', 'logbook_entries.to_callsign')
            ->orderByDesc('logbook_entries.distance')
            ->orderByDesc('logbook_entries.id')
            ->toBase()
            ->get(['logbook_entries.band', 'logbook_entries.mode', 'logbook_entries.distance', 'callsigns.country']);

        $totals = [];
        foreach ($contacts->groupBy('band')->prepend($contacts, self::ALL) as $band => $onBand) {
            foreach ($onBand->groupBy('mode')->prepend($onBand, self::ALL) as $mode => $inMode) {
                $totals[] = [
                    'band' => (string) $band,
                    'mode' => (string) $mode,
                    'total' => $inMode->count(),
                    'regions' => $inMode->pluck('country')->filter()->unique()->count(),
                    'farthest' => $this->leadingRecord($inMode),
                ];
            }
        }

        return $totals;
    }

    /**
     * The farthest contact in the mode that farthestByMode() would list first.
     *
     * @param  Collection<int, object>  $contacts  farthest first
     * @return array{mode: string, distance: int, to_country: string|null}|null
     */
    private function leadingRecord(Collection $contacts): ?array
    {
        $record = $contacts
            ->whereNotNull('distance')
            ->groupBy('mode')
            ->sortByDesc(fn (Collection $inMode): int => $inMode->count())
            ->sortBy(fn (Collection $inMode, string $mode): int => LogbookModeGroup::fromMode($mode)->position())
            ->first()
            ?->first();

        if ($record === null) {
            return null;
        }

        return [
            'mode' => (string) $record->mode,
            'distance' => (int) round((float) $record->distance),
            'to_country' => $record->country,
        ];
    }

    /**
     * Callsign countries are really DXCC entities: Hawaii, Crete and Scotland
     * each count separately, so this is not a count of sovereign countries.
     */
    private function regionCount(): int
    {
        return LogbookEntry::query()
            ->onPublicMap()
            ->join('callsigns', 'callsigns.id', '=', 'logbook_entries.to_callsign')
            ->where('callsigns.country', '!=', '')
            ->distinct()
            ->count('callsigns.country');
    }

    /**
     * Digital modes reach much farther than voice for the same effort, so each
     * mode gets its own record. Voice comes first as the most impressive, then
     * the other groups in legend order, busiest mode first within a group.
     *
     * @return list<array<string, mixed>>
     */
    private function farthestByMode(): array
    {
        return LogbookEntry::query()
            ->onPublicMap()
            ->whereNotNull('distance')
            ->selectRaw('mode, count(*) as contacts')
            ->groupBy('mode')
            ->pluck('contacts', 'mode')
            ->sortDesc()
            ->keys()
            ->sortBy(fn (string $mode): int => LogbookModeGroup::fromMode($mode)->position())
            ->map(fn (string $mode): ?array => $this->contact(
                LogbookEntry::query()
                    ->onPublicMap()
                    ->where('mode', $mode)
                    ->orderByDesc('distance')
                    ->orderByDesc('id')
                    ->first(),
            ))
            ->filter()
            ->values()
            ->all();
    }

    /**
     * Goes through the API resource so nothing private about the home station leaks.
     *
     * @return array<string, mixed>|null
     */
    private function contact(?LogbookEntry $entry): ?array
    {
        if ($entry === null) {
            return null;
        }

        return Arr::only((new LogbookEntryResource($entry))->resolve(), self::CONTACT_FIELDS);
    }
}
