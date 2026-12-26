<?php

use App\Models\Post;

/*
 * The blog body reaches the page through dangerouslySetInnerHTML (blog/show.tsx
 * and the editor preview), so Post::markdown is the only thing between an
 * editor's text and a reader's browser. Nothing a script can run gets through.
 */

it('strips raw HTML that could run a script', function (string $body) {
    $html = Post::markdown($body);

    expect($html)->not->toMatch('/<(script|img|iframe|svg|object|embed|style|form|input)\b/i')
        ->and($html)->not->toMatch('/\son[a-z]+\s*=/i');
})->with([
    'script tag' => ['<script>alert(1)</script>'],
    'image onerror' => ['<img src=x onerror=alert(1)>'],
    'svg onload' => ['<svg onload=alert(1)></svg>'],
    'iframe' => ['<iframe src="https://example.com"></iframe>'],
    'inline in a paragraph' => ['Hello <b onmouseover=alert(1)>there</b>'],
]);

it('refuses links and images that run code', function (string $body) {
    expect(Post::markdown($body))->not->toMatch('/(href|src)="\s*(javascript|vbscript|data:text)/i');
})->with([
    'javascript link' => ['[click](javascript:alert(1))'],
    'mixed case' => ['[click](JaVaScRiPt:alert(1))'],
    'entity encoded' => ['[click](javascript&#58;alert(1))'],
    'vbscript' => ['[click](vbscript:msgbox(1))'],
    'data html' => ['[click](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)'],
    'autolink' => ['<javascript:alert(1)>'],
    'reference link' => ["[click][x]\n\n[x]: javascript:alert(1)"],
    'image source' => ['![x](javascript:alert(1))'],
]);

it('keeps attributes quoted so a title cannot add a handler', function () {
    $html = Post::markdown('![a" onerror="alert(1)](/media/x.webp "t\" onload=\"alert(1)")');

    $dom = new DOMDocument;
    $dom->loadHTML($html, LIBXML_NOERROR);
    $image = $dom->getElementsByTagName('img')->item(0);
    $names = array_values(array_map(fn (DOMAttr $attribute) => $attribute->name, iterator_to_array($image->attributes)));

    expect($names)->toEqualCanonicalizing(['src', 'alt', 'title'])
        ->and($image->getAttribute('alt'))->toBe('a" onerror="alert(1)');
});

it('still renders ordinary formatting and safe links', function () {
    $html = Post::markdown("## Aftercare\n\nUse **sunscreen**. [Book](https://example.com/book)\n\n![Clinic](/media/photos/clinic.webp)");

    expect($html)->toContain('<h2>Aftercare</h2>')
        ->toContain('<strong>sunscreen</strong>')
        ->toContain('href="https://example.com/book"')
        ->toContain('src="/media/photos/clinic.webp"');
});
