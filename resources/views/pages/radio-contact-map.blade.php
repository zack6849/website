<x-base-page title="Radio Contacts" vue="true" maxwidth="max-w-[2000px]">
    <x-slot:buttons>
        <div id="radio-view-toggle"></div>
    </x-slot:buttons>
    <qso-page
        mapbox-key="{{config('services.mapbox.token')}}"
        :config="@js($mapConfig)"
        :qth="@js($qth)"
        :stats="@js($stats)"
        :legend="@js($legend)"
        :last-imported-at="@js($lastImportedAt)"
        :breakdown="@js($breakdown)"
    />
</x-base-page>
