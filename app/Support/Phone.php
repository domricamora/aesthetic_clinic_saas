<?php

namespace App\Support;

/**
 * One spelling per phone number, so "0917 123 4567", "+63 917-123-4567" and
 * "639171234567" are the same client and the same portal sign-in.
 */
final class Phone
{
    /** What a person may type: digits, spaces, dashes, brackets, a leading +. */
    public const PATTERN = '/^\+?[0-9()\s-]{7,20}$/';

    public static function normalize(?string $phone): ?string
    {
        if (blank($phone)) {
            return null;
        }

        $digits = preg_replace('/\D/', '', $phone);

        return match (true) {
            $digits === '' => null,
            strlen($digits) === 11 && str_starts_with($digits, '09') => '+63'.substr($digits, 1),
            strlen($digits) === 10 && str_starts_with($digits, '9') => '+63'.$digits,
            default => '+'.$digits,
        };
    }
}
