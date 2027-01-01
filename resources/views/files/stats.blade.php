<x-base-page title="File views">
    <p class="mb-4">
        <a href="{{ route('file.index') }}" class="auth-link">All files</a>
        <span class="text-gray-500" aria-hidden="true">/</span>
        <a href="{{ $file->url }}" target="_blank" rel="noopener noreferrer" class="auth-link">{{ $file->original_filename }}</a>
    </p>

    <p class="mb-3 text-sm text-gray-600">Views are deleted after {{ $retentionDays }} days, so these numbers cover that period.</p>

    <dl class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        @foreach ([
            'Views' => $stats['views'],
            'Unique visitors' => $stats['visitors'],
            'Last 30 days' => $stats['last_30_days'],
            'Bots and previews' => $stats['bots'],
        ] as $label => $count)
            <div class="border border-gray-200 bg-white p-3">
                <dt class="text-sm text-gray-500">{{ $label }}</dt>
                <dd class="text-2xl font-semibold text-gray-900">{{ number_format($count) }}</dd>
            </div>
        @endforeach
    </dl>

    @if ($stats['referrers']->isNotEmpty())
        <h2 class="mb-2 text-lg font-semibold text-gray-900">Where views came from</h2>
        <ul class="mb-6 divide-y divide-gray-100 border border-gray-200 bg-white text-sm">
            @foreach ($stats['referrers'] as $referrer => $count)
                <li class="flex justify-between gap-4 px-3 py-2">
                    <span class="break-all text-gray-700">{{ $referrer }}</span>
                    <span class="font-semibold text-gray-900">{{ number_format($count) }}</span>
                </li>
            @endforeach
        </ul>
    @endif

    <h2 class="mb-2 text-lg font-semibold text-gray-900">Every view</h2>
    <div class="overflow-x-auto border border-gray-200 bg-white">
        <table class="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead class="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                    <th scope="col" class="px-3 py-2 font-semibold">When</th>
                    <th scope="col" class="px-3 py-2 font-semibold">IP address</th>
                    <th scope="col" class="px-3 py-2 font-semibold">From</th>
                    <th scope="col" class="px-3 py-2 font-semibold">User agent</th>
                </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 text-gray-700">
                @forelse ($views as $view)
                    <tr>
                        <td class="whitespace-nowrap px-3 py-2">
                            <time datetime="{{ $view->viewed_at->toIso8601String() }}">{{ $view->viewed_at->format('M j, Y, g:i A') }}</time>
                        </td>
                        <td class="whitespace-nowrap px-3 py-2">{{ $view->ip }}</td>
                        <td class="break-all px-3 py-2">{{ $view->referrer }}</td>
                        <td class="px-3 py-2">
                            @if ($view->is_bot)
                                <span class="mr-1 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-semibold text-gray-700">Bot</span>
                            @endif
                            {{ $view->user_agent }}
                        </td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="4" class="px-3 py-6 text-center text-gray-500">No views yet.</td>
                    </tr>
                @endforelse
            </tbody>
        </table>
        <div class="border-t border-gray-200 px-3 py-2">{{ $views->links() }}</div>
    </div>
</x-base-page>
