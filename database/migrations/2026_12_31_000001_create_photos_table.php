<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('photos', function (Blueprint $table) {
            $table->id();
            $table->string('flickr_id')->unique();
            $table->string('owner');
            $table->string('title')->default('');
            // Flickr's own fields for each size: {"url_m":"...","width_m":500,"height_m":333,...}
            $table->json('sizes');
            // The place in Flickr's order, newest first.
            $table->unsignedInteger('position')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('photos');
    }
};
