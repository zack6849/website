<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Logbook\SetLogbookEntryVisibility;
use App\Models\Callsign;
use App\Models\LogbookEntry;
use App\Models\POTAPark;
use App\Models\POTAParkType;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class LogbookControllerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Cache::forget('logbook:last_imported_at');
        Cache::forget('logbook:public_contacts');
    }

    #[Test]
    public function radioPageReceivesTheConfiguredApproximateQth(): void
    {
        config([
            'radio.origin.latitude' => 12.3456,
            'radio.origin.longitude' => -65.4321,
        ]);

        $response = $this->get('/radio');

        $response->assertOk();
        $response->assertViewHas('mapConfig', [
            'lat' => 12.3456,
            'lng' => -65.4321,
            'zoom' => 2.5,
        ]);
        $response->assertViewHas('qth', [
            'lat' => 12.3456,
            'lng' => -65.4321,
            'label' => 'Approx. QTH',
        ]);
    }

    #[Test]
    public function radioPageReceivesALegendMatchingTheContactMarkers(): void
    {
        $response = $this->get('/radio');

        $response->assertOk();
        $legend = $response->viewData('legend');

        $this->assertContains(['label' => '20M', 'color' => '#f97316'], $legend['bands']);
        $this->assertSame(['label' => 'Other', 'color' => '#64748b'], end($legend['bands']));
        $this->assertSame(['Voice', 'Digital', 'SSTV', 'Other'], array_column($legend['modes'], 'label'));

        foreach ($legend['modes'] as $mode) {
            $this->assertFileExists(public_path("img/radio-icons/{$mode['icon']}.svg"));
        }
    }

    #[Test]
    public function radioPageSummarisesOnlyPublicMappableContacts(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);
        $australia = Callsign::create(['name' => 'VK6FAR', 'country' => 'Australia']);
        $entries = [
            ['callee' => Callsign::create(['name' => 'K1OLD', 'country' => 'United States']), 'distance' => 500, 'created_at' => '2022-05-01 10:00:00'],
            ['callee' => $australia, 'distance' => 11000, 'created_at' => '2023-05-01 10:00:00'],
            ['callee' => $australia, 'distance' => 10000, 'created_at' => '2024-05-01 10:00:00'],
            ['callee' => Callsign::create(['name' => 'K1NEW', 'country' => 'United States']), 'distance' => null, 'created_at' => '2025-05-01 10:00:00'],
            // Would win every category if they were counted.
            ['callee' => Callsign::create(['name' => 'X1HIDDEN', 'country' => 'Hidden']), 'distance' => 12000, 'created_at' => '2026-05-01 10:00:00', 'hidden_from_public' => true],
            ['callee' => Callsign::create(['name' => 'X1NOWHERE', 'country' => 'Nowhere']), 'distance' => 12000, 'created_at' => '2021-05-01 10:00:00', 'to_latitude' => null, 'to_longitude' => null],
        ];
        foreach ($entries as $entry) {
            $this->createLogbookEntry(['station' => $station, ...$entry, 'created_at' => Carbon::parse($entry['created_at'])]);
        }

        $response = $this->get('/radio');
        $stats = $response->assertOk()->viewData('stats');

        $this->assertSame(4, $stats['total']);
        $this->assertSame(2, $stats['regions']);
        $this->assertSame(2022, $stats['first_contact_year']);
        $this->assertSame(
            [['SSB', 'VK6FAR', 11000]],
            array_map(fn (array $c): array => [$c['mode'], $c['to_callsign'], $c['distance']], $stats['farthest_by_mode']),
        );
        $this->assertSame('K1NEW', $stats['latest']['to_callsign']);
        $this->assertSame('2025-05-01 10:00:00', $stats['latest']['qso_date']);
        $this->assertStringNotContainsString('N0PRIVATE', $response->getContent());
    }

    #[Test]
    public function farthestContactsAreListedPerModeWithVoiceFirst(): void
    {
        $callee = Callsign::create(['name' => 'K1ABC', 'country' => 'United States']);
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);
        foreach ([['SSTV', 900], ['FT4', 9000], ['FT8', 11000], ['FT8', 100], ['SSB', 7000], ['SSB', 300], ['CW', null]] as [$mode, $distance]) {
            $this->createLogbookEntry(compact('callee', 'station', 'mode', 'distance'));
        }

        $farthest = $this->get('/radio')->assertOk()->viewData('stats')['farthest_by_mode'];

        $this->assertSame(
            ['SSB' => 7000, 'FT8' => 11000, 'FT4' => 9000, 'SSTV' => 900],
            array_column($farthest, 'distance', 'mode'),
        );
        // FN20 to FN31: roughly north-east.
        $this->assertSame(65, $farthest[0]['bearing_degrees']);
        $this->assertSame('ENE', $farthest[0]['bearing_cardinal']);
    }

    #[Test]
    public function radioPageBreaksTotalsDownByBandAndTypeOfMode(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);
        $us = Callsign::create(['name' => 'K1ABC', 'country' => 'United States']);
        $au = Callsign::create(['name' => 'VK1ABC', 'country' => 'Australia']);
        foreach ([[$au, '20M', 'FT8', 11000], [$us, '20M', 'FT4', 500], [$us, '20M', 'SSB', 900], [$us, '40M', 'FT8', 700]] as [$callee, $band, $mode, $distance]) {
            $this->createLogbookEntry(compact('callee', 'station', 'band', 'mode', 'distance'));
        }

        $response = $this->get('/radio')->assertOk();
        $this->assertStringNotContainsString('N0PRIVATE', $response->getContent());

        $totals = [];
        foreach ($response->viewData('breakdown') as $row) {
            $totals["{$row['band']} {$row['mode_type']}"] = [$row['total'], $row['regions'], $row['farthest']['distance'], $row['farthest']['to_country']];
        }
        $this->assertSame(['All All', 'All Voice', 'All Digital'], array_slice(array_keys($totals), 0, 3));
        ksort($totals);

        $this->assertSame([
            '20M All' => [3, 2, 11000, 'Australia'],
            '20M Digital' => [2, 2, 11000, 'Australia'],
            '20M Voice' => [1, 1, 900, 'United States'],
            '40M All' => [1, 1, 700, 'United States'],
            '40M Digital' => [1, 1, 700, 'United States'],
            'All All' => [4, 2, 11000, 'Australia'],
            'All Digital' => [3, 2, 11000, 'Australia'],
            'All Voice' => [1, 1, 900, 'United States'],
        ], $totals);
    }

    #[Test]
    public function scoreboardCountsStatesParksAndDays(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);
        $park = POTAPark::create([
            'name' => 'Acadia',
            'reference' => 'US-0001',
            'park_type_id' => POTAParkType::create(['name' => 'National Park'])->id,
            'raw_data' => '{}',
        ]);
        $contacts = [
            ['United States', 'ME', '2023-01-01 01:00:00', $park->id],
            ['United States', 'me', '2023-01-01 23:00:00', $park->id],
            ['United States', 'PR', '2023-01-01 23:30:00', null],
            ['Hawaii', null, '2023-01-02 01:00:00', null],
            ['Italy', 'CO', '2023-01-03 01:00:00', null],
        ];
        foreach ($contacts as $index => [$country, $state, $time, $parkId]) {
            $this->createLogbookEntry([
                'station' => $station,
                'callee' => Callsign::create(['name' => "K{$index}ABC", 'country' => $country]),
                'to_state' => $state,
                'park_id' => $parkId,
                'created_at' => Carbon::parse($time),
            ]);
        }

        $all = $this->get('/radio')->assertOk()->viewData('breakdown')[0];

        $this->assertSame(
            ['states' => 2, 'parks' => 1, 'days' => 3, 'best_day' => 3],
            Arr::only($all, ['states', 'parks', 'days', 'best_day']),
        );
    }

    #[Test]
    public function hidingAContactUpdatesTheTotalsAndTheListsOfBandsAndModes(): void
    {
        $callee = Callsign::create(['name' => 'K1ABC', 'country' => 'United States']);
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);
        $this->createLogbookEntry(compact('callee', 'station') + ['band' => '20M', 'mode' => 'SSB']);
        $hidden = $this->createLogbookEntry(compact('callee', 'station') + ['band' => '6M', 'mode' => 'FT8']);

        $before = $this->get('/radio')->assertOk();
        $this->assertSame(2, $before->viewData('stats')['total']);
        $this->assertSame(2, $before->viewData('breakdown')[0]['total']);

        $hidden->update(['hidden_from_public' => true]);

        $after = $this->get('/radio')->assertOk();
        $this->assertSame(1, $after->viewData('stats')['total']);
        $this->assertSame(['All', '20M'], collect($after->viewData('breakdown'))->pluck('band')->unique()->values()->all());
        $this->getJson('/api/radio/bands')->assertOk()->assertExactJson(['20M']);
        $this->getJson('/api/radio/modes')->assertOk()->assertExactJson(['SSB']);
    }

    #[Test]
    public function radioPageLoadsWithAnEmptyLogbook(): void
    {
        $stats = $this->get('/radio')->assertOk()->viewData('stats');

        $this->assertSame(0, $stats['total']);
        $this->assertSame([], $stats['farthest_by_mode']);
        $this->assertNull($stats['latest']);
    }

    #[Test]
    public function returnsRecentContactsWithoutExposingTheStationCallsign(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);

        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1OLD', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1NEW', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);

        $response = $this->getJson('/api/radio/qsos/band/All/mode/All');

        $response->assertOk();
        $this->assertSame('FeatureCollection', $response->json('type'));
        $this->assertSame([
            'total' => 2,
            'returned' => 2,
            'limit' => 200,
            'sort' => 'newest',
            'last_imported_at' => null,
        ], $response->json('meta'));
        $this->assertSame('K1NEW', $response->json('features.0.properties.to_callsign'));
        $this->assertSame('K1OLD', $response->json('features.1.properties.to_callsign'));
        $this->assertStringNotContainsString('N0PRIVATE', $response->getContent());

        $properties = $response->json('features.0.properties');
        $this->assertArrayNotHasKey('from_callsign', $properties);
        $this->assertArrayNotHasKey('from_grid', $properties);
        $this->assertArrayNotHasKey('from_coordinates', $properties);
        $this->assertArrayNotHasKey('from_latitude', $properties);
        $this->assertArrayNotHasKey('from_longitude', $properties);
        $this->assertArrayNotHasKey('qrz_logid', $properties);
        $this->assertArrayNotHasKey('entry_key', $properties);
        $this->assertArrayNotHasKey('hidden_from_public', $properties);
    }

    #[Test]
    public function searchesContactedStationFieldsButNotTheStationCallsign(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);

        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K5ARK', 'country' => 'United States']),
            'comments' => 'Nice contact from Arkansas',
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'W1OTHER', 'country' => 'United States']),
            'comments' => 'Quick exchange',
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);

        $matched = $this->getJson('/api/radio/qsos/band/All/mode/All?search=Arkansas');

        $matched->assertOk();
        $this->assertCount(1, $matched->json('features'));
        $this->assertSame([
            'total' => 1,
            'returned' => 1,
            'limit' => 200,
            'sort' => 'newest',
            'last_imported_at' => null,
        ], $matched->json('meta'));
        $this->assertSame('K5ARK', $matched->json('features.0.properties.to_callsign'));

        $private = $this->getJson('/api/radio/qsos/band/All/mode/All?search=N0PRIVATE');

        $private->assertOk();
        $this->assertCount(0, $private->json('features'));
        $this->assertSame([
            'total' => 0,
            'returned' => 0,
            'limit' => 200,
            'sort' => 'newest',
            'last_imported_at' => null,
        ], $private->json('meta'));
    }

    #[Test]
    public function reportsTotalMatchesWhenTheResponseIsLimited(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);

        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1ONE', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1TWO', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);

        $response = $this->getJson('/api/radio/qsos/band/20M/mode/SSB?limit=1');

        $response->assertOk();
        $this->assertCount(1, $response->json('features'));
        $this->assertSame([
            'total' => 2,
            'returned' => 1,
            'limit' => 1,
            'sort' => 'newest',
            'last_imported_at' => null,
        ], $response->json('meta'));
        $this->assertSame('K1ONE', $response->json('features.0.properties.to_callsign'));
    }

    #[Test]
    public function sortsContactsBeforeApplyingTheResponseLimit(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);

        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1NEAR', 'country' => 'United States']),
            'distance' => 120,
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1DX', 'country' => 'Australia']),
            'distance' => 9500,
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1MID', 'country' => 'United States']),
            'distance' => 1400,
            'created_at' => Carbon::parse('2026-07-17 10:00:00'),
        ]);

        $dx = $this->getJson('/api/radio/qsos/band/20M/mode/SSB?sort=distance_desc&limit=2');

        $dx->assertOk();
        $this->assertSame([
            'total' => 3,
            'returned' => 2,
            'limit' => 2,
            'sort' => 'distance_desc',
            'last_imported_at' => null,
        ], $dx->json('meta'));
        $this->assertSame('K1DX', $dx->json('features.0.properties.to_callsign'));
        $this->assertSame('K1MID', $dx->json('features.1.properties.to_callsign'));

        $oldest = $this->getJson('/api/radio/qsos/band/20M/mode/SSB?sort=oldest&limit=1');

        $oldest->assertOk();
        $this->assertSame([
            'total' => 3,
            'returned' => 1,
            'limit' => 1,
            'sort' => 'oldest',
            'last_imported_at' => null,
        ], $oldest->json('meta'));
        $this->assertSame('K1MID', $oldest->json('features.0.properties.to_callsign'));
    }

    #[Test]
    public function hiddenContactsAreExcludedFromThePublicLogbook(): void
    {
        $station = Callsign::create(['name' => 'N0PRIVATE', 'country' => 'United States']);

        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1PUBLIC', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $station,
            'callee' => Callsign::create(['name' => 'K1HIDDEN', 'country' => 'United States']),
            'hidden_from_public' => true,
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);

        $response = $this->getJson('/api/radio/qsos/band/20M/mode/SSB');

        $response->assertOk();
        $this->assertSame([
            'total' => 1,
            'returned' => 1,
            'limit' => 200,
            'sort' => 'newest',
            'last_imported_at' => null,
        ], $response->json('meta'));
        $this->assertSame('K1PUBLIC', $response->json('features.0.properties.to_callsign'));
        $this->assertStringNotContainsString('K1HIDDEN', $response->getContent());
    }

    #[Test]
    public function wholeLogbookIsCachedButNeverServesAHiddenContact(): void
    {
        $older = $this->createLogbookEntry([
            'callee' => Callsign::create(['name' => 'K1OLDER', 'country' => 'United States']),
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'station' => $older->station,
            'callee' => Callsign::create(['name' => 'K1NEWER', 'country' => 'Canada']),
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $callsigns = fn (): array => $this->getJson('/api/radio/qsos')->assertOk()
            ->json('features.*.properties.to_callsign');

        $this->assertSame(['K1NEWER', 'K1OLDER'], $callsigns());
        $this->assertSame(['K1NEWER', 'K1OLDER'], $callsigns());

        app(SetLogbookEntryVisibility::class)->hide($older);
        $this->assertSame(['K1NEWER'], $callsigns());

        app(SetLogbookEntryVisibility::class)->show($older);
        $response = $this->getJson('/api/radio/qsos');
        $this->assertSame(2, $response->json('meta.total'));
        $this->assertEquals([-72, 41], $response->json('features.0.geometry.coordinates'));
        $this->assertArrayNotHasKey('from_callsign', $response->json('features.0.properties'));
        $this->assertStringNotContainsString('N0CALL', $response->getContent());
    }

    #[Test]
    public function includesTheCachedQrzImportTimestampInMetadata(): void
    {
        Cache::forever('logbook:last_imported_at', Carbon::parse('2026-07-21 15:30:00 UTC')->timestamp);

        $this->createLogbookEntry([
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);

        $response = $this->getJson('/api/radio/qsos/band/20M/mode/SSB');

        $response->assertOk();
        $this->assertSame('2026-07-21T15:30:00+00:00', $response->json('meta.last_imported_at'));
    }

    #[Test]
    public function returnsAndSearchesSpecificContactLocationFields(): void
    {
        $this->createLogbookEntry([
            'callee' => Callsign::create(['name' => 'KL7ABC', 'country' => 'United States']),
            'to_city' => 'Anchorage',
            'to_state' => 'AK',
            'to_county' => 'Anchorage',
            'created_at' => Carbon::parse('2026-07-19 10:00:00'),
        ]);
        $this->createLogbookEntry([
            'callee' => Callsign::create(['name' => 'W1OTHER', 'country' => 'United States']),
            'to_city' => 'Orlando',
            'to_state' => 'FL',
            'created_at' => Carbon::parse('2026-07-18 10:00:00'),
        ]);

        $response = $this->getJson('/api/radio/qsos/band/All/mode/All?search=Anchorage');

        $response->assertOk();
        $this->assertSame(1, $response->json('meta.total'));
        $this->assertSame('KL7ABC', $response->json('features.0.properties.to_callsign'));
        $this->assertSame('Anchorage', $response->json('features.0.properties.to_city'));
        $this->assertSame('AK', $response->json('features.0.properties.to_state'));
        $this->assertSame('Anchorage, AK', $response->json('features.0.properties.display_location'));
    }

    private function createLogbookEntry(array $attributes = []): LogbookEntry
    {
        $station = $attributes['station']
            ?? Callsign::create(['name' => 'N0CALL', 'country' => 'United States']);
        $callee = $attributes['callee']
            ?? Callsign::create(['name' => 'W1AW', 'country' => 'United States']);

        unset($attributes['station'], $attributes['callee']);

        return LogbookEntry::create(array_merge([
            'from_callsign' => $station->id,
            'to_callsign' => $callee->id,
            'frequency' => 14.250,
            'band' => '20M',
            'mode' => 'SSB',
            'rst_sent' => '59',
            'rst_received' => '59',
            'from_grid' => 'FN20',
            'from_coordinates' => '40.00000,-75.00000',
            'from_latitude' => '40.00000',
            'from_longitude' => '-75.00000',
            'to_grid' => 'FN31',
            'to_coordinates' => '41.00000,-72.00000',
            'to_latitude' => '41.00000',
            'to_longitude' => '-72.00000',
            'distance' => 100,
            'comments' => 'Nice contact',
            'category' => 'default',
        ], $attributes));
    }
}
