<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Jobs\Files\RecordFileViewJob;
use App\Livewire\Files\FileIndex;
use App\Models\File;
use App\Models\FileView;
use App\Models\User;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class FileViewTest extends TestCase
{
    private const string BROWSER = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';

    private User $owner;
    private File $file;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = User::factory()->create();
        $this->file = File::factory()->create(['user_id' => $this->owner->id, 'filename' => Str::uuid() . '.jpg']);
    }

    #[Test]
    #[DataProvider('publicRoutes')]
    public function openingALinkRecordsTheViewWithoutTheRedirectBeingRemembered(string $route): void
    {
        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])
            ->withHeaders(['User-Agent' => self::BROWSER, 'Referer' => 'https://Example.com/reset?token=secret'])
            ->get(route($route, $this->file->filename));

        $response->assertStatus(302)->assertRedirect($this->file->url);
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $view = $this->file->views()->sole();
        $this->assertSame('203.0.113.9', $view->ip);
        $this->assertSame(self::BROWSER, $view->user_agent);
        $this->assertSame('example.com', $view->referrer);
        $this->assertFalse($view->is_bot);
    }

    public static function publicRoutes(): array
    {
        return ['current link' => ['file.show'], 'old link' => ['file.old.redirect']];
    }

    #[Test]
    public function theOwnersOwnVisitsAndHeadRequestsAreNotRecorded(): void
    {
        $this->head(route('file.show', $this->file->filename));
        $this->actingAs($this->owner)->get(route('file.show', $this->file->filename));

        $this->assertSame(0, FileView::query()->count());
    }

    #[Test]
    #[DataProvider('userAgents')]
    public function botsAreToldFromPeople(string $userAgent, bool $isBot): void
    {
        $this->withHeaders(['User-Agent' => $userAgent])->get(route('file.show', $this->file->filename));

        $this->assertSame($isBot, $this->file->views()->sole()->is_bot);
    }

    public static function userAgents(): array
    {
        return [
            'Discord' => ['Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)', true],
            'Slack' => ['Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', true],
            'curl' => ['curl/8.11.0', true],
            'none' => ['', true],
            'iPhone' => ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', false],
            'Cubot phone' => ['Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', false],
        ];
    }

    #[Test]
    public function oversizedAndInvalidHeadersAreStillRecorded(): void
    {
        $this->withHeaders(['User-Agent' => "Firefox \xC3\x28" . str_repeat('a', 5000)])
            ->get(route('file.show', $this->file->filename))
            ->assertRedirect($this->file->url);

        $userAgent = $this->file->views()->sole()->user_agent;
        $this->assertTrue(mb_check_encoding($userAgent, 'UTF-8'));
        $this->assertSame(1000, mb_strlen($userAgent));
    }

    #[Test]
    public function theFileStillOpensWhenTheViewCannotBeSaved(): void
    {
        Exceptions::fake();
        Schema::drop('file_views');

        $this->get(route('file.show', $this->file->filename))->assertRedirect($this->file->url);

        Exceptions::assertReportedCount(1);
    }

    #[Test]
    public function theOwnerSeesCountsWithoutBots(): void
    {
        $this->recordView(['ip' => '203.0.113.1', 'referrer' => 'example.com']);
        $this->recordView(['ip' => '203.0.113.1', 'user_agent' => '<script>alert(1)</script>']);
        $this->recordView(['ip' => '203.0.113.2', 'viewed_at' => now()->subDays(60)]);
        $this->recordView(['ip' => '203.0.113.3', 'is_bot' => true]);

        $this->actingAs($this->owner)->get(route('file.stats', $this->file->filename))
            ->assertOk()
            ->assertViewHas('stats', function (array $stats): bool {
                $this->assertSame(
                    ['views' => 3, 'visitors' => 2, 'last_30_days' => 2, 'bots' => 1],
                    array_slice($stats, 0, 4),
                );
                $this->assertSame(['example.com' => 1], $stats['referrers']->all());

                return true;
            })
            ->assertDontSee('<script>alert(1)</script>', false);

        Livewire::actingAs($this->owner)->test(FileIndex::class)
            ->assertSeeHtml(route('file.stats', $this->file->filename))
            ->tap(fn ($component) => $this->assertSame(3, $component->instance()->files->first()->views_count));
    }

    #[Test]
    public function nobodyElseSeesTheStats(): void
    {
        $url = route('file.stats', $this->file->filename);

        $this->get($url)->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->get($url)->assertForbidden();
    }

    #[Test]
    public function repeatedViewsAreRecordedOnceAMinuteButAlwaysOpenTheFile(): void
    {
        $url = route('file.show', $this->file->filename);

        $this->get($url)->assertRedirect($this->file->url);
        $this->get($url)->assertRedirect($this->file->url);
        $this->assertSame(1, FileView::query()->count());

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])->get($url);
        $this->assertSame(2, FileView::query()->count());

        $this->travel(61)->seconds();
        $this->get($url);
        $this->assertSame(3, FileView::query()->count());
    }

    #[Test]
    public function oneAddressCanOnlyAddSoManyViewsADay(): void
    {
        RateLimiter::increment('file-views:127.0.0.1', 86400, 300);

        $this->get(route('file.show', $this->file->filename))->assertRedirect($this->file->url);

        $this->assertSame(0, FileView::query()->count());
    }

    #[Test]
    public function viewsWaitInTheirOwnQueueOncePerVisitorAndFile(): void
    {
        Queue::fake();
        $url = route('file.show', $this->file->filename);

        $this->get($url);
        // Past the limit of one a minute, but the first is still waiting.
        $this->travel(2)->minutes();
        $this->get($url)->assertRedirect($this->file->url);

        Queue::assertPushedTimes(RecordFileViewJob::class, 1);
        Queue::assertPushedOn('file-views', RecordFileViewJob::class);

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])->get($url);
        Queue::assertPushedTimes(RecordFileViewJob::class, 2);
    }

    #[Test]
    public function onlyViewsOlderThanNinetyDaysArePruned(): void
    {
        $this->recordView(['ip' => '203.0.113.1', 'viewed_at' => now()->subDays(91)]);
        $this->recordView(['ip' => '203.0.113.2', 'viewed_at' => now()->subDays(89)]);

        $this->artisan('model:prune', ['--model' => FileView::class])->assertSuccessful();

        $this->assertSame(['203.0.113.2'], FileView::query()->pluck('ip')->all());
        $this->assertModelExists($this->file);
    }

    #[Test]
    public function deletingAFileDeletesItsViews(): void
    {
        $this->recordView([]);

        $this->file->delete();

        $this->assertSame(0, FileView::query()->count());
    }

    private function recordView(array $attributes): void
    {
        $this->file->views()->create($attributes + ['ip' => '203.0.113.1', 'user_agent' => self::BROWSER, 'viewed_at' => now()]);
    }
}
