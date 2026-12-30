<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The importer used to store QRZ's kilometer distances unconverted in a column
 * documented as miles. It now converts them, so existing rows need to catch up.
 */
return new class extends Migration
{
    private const float KILOMETERS_PER_MILE = 1.609344;

    public function up(): void
    {
        DB::table('logbook_entries')
            ->whereNotNull('distance')
            ->update(['distance' => DB::raw('ROUND(distance / ' . self::KILOMETERS_PER_MILE . ')')]);
    }

    public function down(): void
    {
        DB::table('logbook_entries')
            ->whereNotNull('distance')
            ->update(['distance' => DB::raw('ROUND(distance * ' . self::KILOMETERS_PER_MILE . ')')]);
    }
};
