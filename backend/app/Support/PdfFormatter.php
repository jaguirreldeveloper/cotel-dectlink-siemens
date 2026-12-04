<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use DateTimeInterface;

class PdfFormatter
{
    public static function text(mixed $value, string $fallback = '—'): string
    {
        if ($value === null) {
            return $fallback;
        }

        if (is_string($value)) {
            $trimmed = trim($value);

            return $trimmed === '' ? $fallback : $trimmed;
        }

        if (is_scalar($value)) {
            $trimmed = trim((string) $value);

            return $trimmed === '' ? $fallback : $trimmed;
        }

        return $fallback;
    }

    public static function number(mixed $value, int $decimals = 0, string $fallback = '—'): string
    {
        if ($value === null || $value === '') {
            return $fallback;
        }

        if (! is_numeric($value)) {
            return $fallback;
        }

        return number_format((float) $value, $decimals, '.', '');
    }

    public static function unit(mixed $value, string $unit, int $decimals = 0, string $fallback = '—'): string
    {
        $formatted = self::number($value, $decimals, $fallback);
        if ($formatted === $fallback) {
            return $fallback;
        }

        return $formatted.' '.$unit;
    }

    public static function coords(mixed $lat, mixed $lng, string $fallback = '—'): string
    {
        if ($lat === null || $lng === null || $lat === '' || $lng === '' || ! is_numeric($lat) || ! is_numeric($lng)) {
            return $fallback;
        }

        return self::number($lat, 6).' , '.self::number($lng, 6);
    }

    public static function dateTimeLaPaz(mixed $value, string $fallback = '—'): string
    {
        if ($value === null || $value === '') {
            return $fallback;
        }

        try {
            if ($value instanceof DateTimeInterface) {
                $dt = CarbonImmutable::instance($value);
            } else {
                $dt = CarbonImmutable::parse((string) $value);
            }

            $dt = $dt->setTimezone('America/La_Paz');

            return $dt->format('d/m/Y H:i').' (UTC-4)';
        } catch (\Throwable) {
            return $fallback;
        }
    }

    public static function boolLabel(mixed $value, string $yes = 'Sí', string $no = 'No', string $fallback = '—'): string
    {
        if ($value === null || $value === '') {
            return $fallback;
        }

        if (is_bool($value)) {
            return $value ? $yes : $no;
        }

        if (is_numeric($value)) {
            return ((int) $value) === 1 ? $yes : $no;
        }

        $normalized = mb_strtolower(trim((string) $value));
        if (in_array($normalized, ['1', 'true', 'si', 'sí', 'yes'], true)) {
            return $yes;
        }
        if (in_array($normalized, ['0', 'false', 'no'], true)) {
            return $no;
        }

        return $fallback;
    }

    /**
     * @param  array<int, mixed>|null  $items
     */
    public static function list(?array $items, string $separator = ' | ', string $fallback = '—'): string
    {
        if ($items === null || $items === []) {
            return $fallback;
        }

        $normalized = [];
        foreach ($items as $item) {
            $text = self::text($item, '');
            if ($text !== '') {
                $normalized[] = $text;
            }
        }

        return $normalized === [] ? $fallback : implode($separator, $normalized);
    }

    public static function filename(string $name): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name);
        $ascii = is_string($ascii) ? $ascii : $name;
        $ascii = preg_replace('/[^A-Za-z0-9._-]+/', '-', $ascii) ?? $name;
        $ascii = trim($ascii, '-_.');

        return $ascii !== '' ? $ascii : 'reporte.pdf';
    }
}
