<?php

use App\Models\Post;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
    $this->owner = User::where('email', 'owner@aestheticclinic.test')->firstOrFail();
});

afterEach(function () {
    File::deleteDirectory(public_path('media/photos/journal'));
});

it('writes a blog post and publishes it', function () {
    $this->actingAs($this->owner)->get('/admin/blog')->assertOk();

    $this->actingAs($this->owner)->post('/admin/blog', [
        'title' => 'Caring for skin after a peel',
        'category' => 'Skin care',
        'tags' => 'aftercare, peels, aftercare',
        'excerpt' => 'What to do in the first week.',
        'body' => "Keep it simple.\n\n## The first week\n\nUse **sunscreen** every day.\n\n<script>alert(1)</script>",
        'takeaways' => "Sunscreen daily\nNo scrubs for a week",
        'author_name' => 'Aesthetic Clinic clinical team',
        'is_published' => '1',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $post = Post::where('slug', 'caring-for-skin-after-a-peel')->sole();
    expect($post->takeaways)->toHaveCount(2)->and($post->tags)->toBe(['aftercare', 'peels'])->and($post->status())->toBe('published');

    $this->get('/blog/caring-for-skin-after-a-peel')->assertOk()
        ->assertSee('<strong>sunscreen</strong>', false)
        ->assertDontSee('<script>alert(1)</script>', false);
    // Old journal links land on the blog.
    $this->get('/journal/caring-for-skin-after-a-peel')->assertRedirect('/blog/caring-for-skin-after-a-peel');
});

it('keeps a scheduled post off the site until its date', function () {
    $this->actingAs($this->owner)->post('/admin/blog', [
        'title' => 'Coming soon', 'category' => 'News', 'excerpt' => 'Soon.', 'body' => 'Soon.',
        'author_name' => 'Team', 'is_published' => '1', 'published_at' => now()->addDays(3)->format('Y-m-d\TH:i'),
    ])->assertSessionHasNoErrors();

    expect(Post::where('slug', 'coming-soon')->sole()->status())->toBe('scheduled');
    $this->get('/blog/coming-soon')->assertNotFound();
});

it('moves a post to the trash and back', function () {
    $post = Post::first();
    $this->actingAs($this->owner)->delete("/admin/blog/{$post->id}")->assertRedirect();
    $this->get("/blog/{$post->slug}")->assertNotFound();

    $this->actingAs($this->owner)->post("/admin/blog/{$post->id}/restore")->assertRedirect();
    expect(Post::find($post->id))->not->toBeNull();
});

it('lets a content editor write drafts but not publish without blog.publish', function () {
    $writer = User::factory()->create(['organization_id' => $this->owner->organization_id]);
    $writer->assignRole('Content Editor');
    $writer->roles->first()->revokePermissionTo('blog.publish');

    $this->actingAs($writer)->post('/admin/blog', [
        'title' => 'Draft only', 'category' => 'News', 'excerpt' => 'x', 'body' => 'x', 'author_name' => 'Team', 'is_published' => '1',
    ])->assertForbidden();

    $this->actingAs($writer)->post('/admin/blog', [
        'title' => 'Draft only', 'category' => 'News', 'excerpt' => 'x', 'body' => 'x', 'author_name' => 'Team', 'is_published' => '0',
    ])->assertSessionHasNoErrors();
    expect(Post::where('slug', 'draft-only')->sole()->status())->toBe('draft');
});

it('keeps the content screens away from front desk staff', function () {
    $reception = User::where('email', 'reception@aestheticclinic.test')->firstOrFail();

    $this->actingAs($reception)->post('/admin/blog', ['title' => 'x'])->assertForbidden();
});
