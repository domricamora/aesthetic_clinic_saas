<?php

use App\Models\Package;
use App\Models\Post;
use App\Models\Treatment;

$cards = [];
$add = function (string $key, string $title, ?string $subtitle, ?string $image) use (&$cards) {
    $rel = strstr((string) $image, 'media/');
    if (! $rel || ! is_file(public_path($rel))) {
        echo "fallback photo: {$key} ({$image})\n";
        $rel = 'media/photos/site/branch-makati.jpg';
    }
    $cards[] = ['key' => $key, 'title' => $title, 'subtitle' => (string) $subtitle, 'image' => public_path($rel)];
};
$site = 'media/photos/site/';
foreach ([
    ['home', 'Aesthetic, laser and slimming clinic', 'Prices online. Book a consultation.', 'hero-portrait'],
    ['treatments', 'Treatments and prices', 'Every treatment with its price and session time', 'facial'],
    ['about', 'About the clinic', 'An assessment before every plan, and plain pricing', 'about-1'],
    ['contact', 'Contact and branches', 'Addresses, phone numbers and opening hours', 'reception'],
    ['membership', 'Membership', 'Monthly tiers with treatment allowances and member pricing', 'membership'],
    ['promotions', 'Promotions and packages', 'Current offers and what each includes', 'iv-lounge'],
    ['before-after', 'Before and after', 'Illustrative comparisons, never promised results', 'texture'],
    ['book', 'Book a consultation', 'Choose a branch, a clinician and a time. No account needed.', 'consultation'],
    ['journal', 'Blog', 'Plain-language notes on skin care, aftercare and treatments', 'journal-1'],
] as [$key, $title, $subtitle, $photo]) {
    $add($key, $title, $subtitle, "{$site}{$photo}.jpg");
}
foreach (Treatment::where('is_active', true)->get() as $t) {
    $add('treatment-'.$t->slug, $t->name, $t->summary, $t->image);
}
foreach (Post::live()->get() as $p) {
    $add('post-'.$p->slug, $p->title, $p->excerpt, $p->image);
}
foreach (Package::where('is_active', true)->where('is_public', true)->get() as $p) {
    $add('package-'.$p->slug, $p->name, $p->summary, $p->image);
}
file_put_contents(storage_path('app/og-pages.json'), json_encode($cards, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
echo count($cards)." cards\n";
