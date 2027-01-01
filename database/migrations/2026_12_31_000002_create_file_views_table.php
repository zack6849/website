<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('file_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('file_id')->constrained('files')->cascadeOnDelete();
            $table->ipAddress('ip')->nullable();
            $table->text('user_agent')->nullable();
            $table->text('referrer')->nullable();
            // Link previews, crawlers and scripts, which are kept out of the view counts.
            $table->boolean('is_bot')->default(false);
            $table->timestamp('viewed_at')->useCurrent();

            $table->index(['file_id', 'is_bot', 'viewed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('file_views');
    }
};
