@extends('layouts.app')

@section('title', 'Portfolio')

@push('scripts')
    @vite('resources/js/vue.js')
@endpush
@section('content')
    <div class="w-full">
        <x-backgrounds.home-banner :background="$background" />
        <div class="mt-4 md:mt-6">
            <showcase
                :categories='@json($techCategories)'
                :exploring='@json($exploringTech)'
                :projects='@json($projects)'
            ></showcase>
        </div>

        <section class="mt-12 flex flex-col gap-4 border-t border-gray-100 py-10 sm:flex-row sm:items-center sm:justify-between">
            <h2 class="text-2xl font-semibold tracking-tight text-gray-900">Get in touch</h2>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
                <a href="mailto:{{ config('app.contact_email') }}" class="btn-primary inline-flex items-center gap-2 bg-brand-700 px-6 py-3 font-semibold hover:bg-brand-900">
                    <i class="fa fa-paper-plane" aria-hidden="true"></i> Email me
                </a>
                <a href="https://www.linkedin.com/in/zack6849/" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 font-medium text-brand-700 hover:text-brand-900">
                    <i class="fab fa-linkedin" aria-hidden="true"></i> LinkedIn
                </a>
            </div>
        </section>
    </div>
@endsection
