<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The journal becomes the blog (owner, 2026-10-27): tags, search-engine
 * fields, the account that wrote it, and a trash a post can come back from.
 * Bodies are Markdown now; the old plain paragraphs already are.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            $table->json('tags')->nullable()->after('category');
            $table->string('seo_title', 70)->nullable()->after('takeaways');
            $table->string('seo_description', 170)->nullable()->after('seo_title');
            $table->foreignId('user_id')->nullable()->after('organization_id')->constrained()->nullOnDelete();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->dropConstrainedForeignId('user_id');
            $table->dropColumn(['tags', 'seo_title', 'seo_description']);
        });
    }
};
