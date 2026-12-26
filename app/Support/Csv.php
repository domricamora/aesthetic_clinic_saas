<?php

namespace App\Support;

/**
 * A row of a CSV download.
 *
 * Excel and Sheets read a cell that starts with = + - @ (or a tab or a
 * carriage return) as a formula, and the names and notes typed into the public
 * booking, chat and enquiry forms end up in these exports. Such text is
 * prefixed with an apostrophe so it opens as the words that were typed.
 * Numbers, negative ones included, are left as numbers.
 */
final class Csv
{
    /**
     * @param  resource  $handle
     * @param  array<int, mixed>  $row
     */
    public static function put($handle, array $row): void
    {
        fputcsv($handle, array_map(self::cell(...), $row));
    }

    public static function cell(mixed $value): mixed
    {
        return is_string($value) && ! is_numeric($value) && preg_match('/^[=+\-@\t\r]/', $value) === 1
            ? "'".$value
            : $value;
    }
}
