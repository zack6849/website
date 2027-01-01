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

    private const array US_STATES = [
        'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY',
        'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND',
        'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
    ];

    private const array CONTACT_FIELDS = [
        'to_callsign', 'to_country', 'display_location', 'mode', 'distance', 'qso_date',
        'bearing_degrees', 'bearing_cardinal',
    ];

    public function __construct(
        private readonly LogbookCache $logbookCache,
    ) {
    }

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
        return $this->logbookCache->rememberSummary($this->calculateSummary(...));
    }

    private function calculateSummary(): array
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
     * The same totals for every band and type of mode worked, and for "All" of either.
     * Types are in legend order: visitors know voice from digital, not FT8 from FT4.
     *
     * @return list<array{
     *     band: string,
     *     mode_type: string,
     *     total: int,
     *     regions: int,
     *     states: int,
     *     parks: int,
     *     days: int,
     *     best_day: int,
     *     farthest: array{distance: int, to_country: string|null}|null,
     * }>
     */
    public function breakdown(): array
    {
        return $this->logbookCache->rememberBreakdown($this->calculateBreakdown(...));
    }

    private function calculateBreakdown(): array
    {
        $contacts = LogbookEntry::query()
            ->onPublicMap()
            ->leftJoin('callsigns', 'callsigns.id', '=', 'logbook_entries.to_callsign')
            ->orderByDesc('logbook_entries.distance')
            ->orderByDesc('logbook_entries.id')
            ->toBase()
            ->get([
                'logbook_entries.band', 'logbook_entries.mode', 'logbook_entries.distance',
                'logbook_entries.to_state', 'logbook_entries.park_id', 'logbook_entries.created_at',
                'callsigns.country',
            ]);

        $totals = [];
        foreach ($contacts->groupBy('band')->prepend($contacts, self::ALL) as $band => $onBand) {
            $byType = $onBand
                ->groupBy(fn (object $contact): string => LogbookModeGroup::fromMode($contact->mode)->label())
                ->sortBy(fn (Collection $ofType): int => LogbookModeGroup::fromMode($ofType->first()->mode)->position());
            foreach ($byType->prepend($onBand, self::ALL) as $type => $ofType) {
                $totals[] = [
                    'band' => (string) $band,
                    'mode_type' => (string) $type,
                    ...$this->totals($ofType),
                ];
            }
        }

        return $totals;
    }

    /**
     * @param  Collection<int, object>  $contacts  farthest first
     * @return array<string, mixed>  as described for breakdown()
     */
    private function totals(Collection $contacts): array
    {
        $contactsByDay = $contacts->countBy(
            fn (object $contact): string => substr((string) $contact->created_at, 0, 10),
        );

        return [
            'total' => $contacts->count(),
            'regions' => $contacts->pluck('country')->filter()->unique()->count(),
            'states' => $contacts->map($this->usState(...))->filter()->unique()->count(),
            'parks' => $contacts->pluck('park_id')->filter()->unique()->count(),
            'days' => $contactsByDay->count(),
            'best_day' => (int) $contactsByDay->max(),
            'farthest' => $this->farthest($contacts),
        ];
    }

    /**
     * Alaska and Hawaii are their own DXCC entities, often logged without a state.
     * Other countries have codes that look like states.
     */
    private function usState(object $contact): ?string
    {
        $state = match ($contact->country) {
            'Alaska' => 'AK',
            'Hawaii' => 'HI',
            'United States' => strtoupper(trim((string) $contact->to_state)),
            default => null,
        };

        return in_array($state, self::US_STATES, true) ? $state : null;
    }

    /**
     * @param  Collection<int, object>  $contacts  farthest first
     * @return array{distance: int, to_country: string|null}|null
     */
    private function farthest(Collection $contacts): ?array
    {
        $record = $contacts->whereNotNull('distance')->first();

        if ($record === null) {
            return null;
        }

        return [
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
