<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The staff manual: one PDF kept in docs/, opened in the browser's own viewer (with its bookmarks and search)
 * for anyone signed in to the office. It shows internal screens, so it is never a public file.
 */
class ManualController extends Controller
{
    public function __invoke(): BinaryFileResponse
    {
        $path = base_path('docs/user-manual.pdf');

        abort_unless(is_file($path), 404);

        return response()->file($path, ['Content-Type' => 'application/pdf'])
            ->setContentDisposition('inline', 'Aesthetic-Clinic-staff-manual.pdf')
            ->setPrivate();
    }
}
