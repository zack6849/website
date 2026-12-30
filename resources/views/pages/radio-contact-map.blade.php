<x-base-page title="Radio Contacts" vue="true">
    <x-slot:buttons>
        <div id="radio-view-toggle"></div>
    </x-slot:buttons>
    <qso-page
        mapbox-key="{{config('services.mapbox.token')}}"
        :config="@js($mapConfig)"
        :qth="@js($qth)"
        :stats="@js($stats)"
        :legend="@js($legend)"
        :breakdown="@js($breakdown)"
    />
</x-base-page>
