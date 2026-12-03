<?php

namespace App\Services\Pdf;

use App\Support\PdfFormatter;
use Illuminate\Support\Carbon;
use Spatie\LaravelPdf\Enums\Format;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;
use Symfony\Component\HttpFoundation\Response;

class CotelPdfService
{
    /**
     * @param  array{
     *   view: string,
     *   filename?: string,
     *   disposition?: 'attachment'|'inline',
     *   paper?: string,
     *   orientation?: 'portrait'|'landscape',
     *   header?: array<string, mixed>,
     *   meta?: array<string, mixed>,
     *   data?: array<string, mixed>
     * }  $payload
     */
    public function generate(array $payload): Response
    {
        $builder = $this->builder($payload);
        $disposition = $payload['disposition'] ?? 'attachment';

        $builder = $disposition === 'inline'
            ? $builder->inline()
            : $builder->download();

        return $builder->toResponse(request());
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function builder(array $payload): PdfBuilder
    {
        $header = is_array($payload['header'] ?? null) ? $payload['header'] : [];
        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $data = is_array($payload['data'] ?? null) ? $payload['data'] : [];

        $generatedAt = $meta['generated_at'] ?? now();
        $generatedAt = $generatedAt instanceof \DateTimeInterface
            ? Carbon::instance($generatedAt)
            : Carbon::parse((string) $generatedAt);

        $headerData = [
            'system' => PdfFormatter::text($header['system'] ?? 'COTEL R.L. — Siemens DECTlink', 'COTEL R.L. — Siemens DECTlink'),
            'module' => PdfFormatter::text($header['module'] ?? 'Gestión de Planta Externa', 'Gestión de Planta Externa'),
            'title' => PdfFormatter::text($header['title'] ?? 'Reporte', 'Reporte'),
            'code' => PdfFormatter::text($header['code'] ?? null),
            'id' => PdfFormatter::text($header['id'] ?? null),
            'generated_at' => PdfFormatter::dateTimeLaPaz($generatedAt),
        ];

        $footerData = [
            'classification' => PdfFormatter::text($meta['classification'] ?? 'COTEL DECTlink — Uso interno', 'COTEL DECTlink — Uso interno'),
            'generated_by' => PdfFormatter::text($meta['generated_by'] ?? null),
            'generated_at' => PdfFormatter::dateTimeLaPaz($generatedAt),
            'code' => PdfFormatter::text($header['code'] ?? null),
            'id' => PdfFormatter::text($header['id'] ?? null),
        ];

        $filename = PdfFormatter::filename((string) ($payload['filename'] ?? 'reporte.pdf'));
        if (! str_ends_with(mb_strtolower($filename), '.pdf')) {
            $filename .= '.pdf';
        }

        $orientation = mb_strtolower((string) ($payload['orientation'] ?? 'portrait'));
        $paper = mb_strtolower((string) ($payload['paper'] ?? 'a4'));

        $builder = Pdf::view((string) $payload['view'], array_merge($data, [
            'pdfHeader' => $headerData,
            'pdfFooter' => $footerData,
            'pdfMeta' => $meta,
            'pdfFilters' => is_array($meta['filters'] ?? null) ? $meta['filters'] : [],
        ]))
            ->format($this->resolveFormat($paper))
            ->name($filename)
            ->margins(top: 28, right: 12, bottom: 22, left: 12, unit: 'mm')
            ->headerView('pdf.layouts.header', $headerData)
            ->footerView('pdf.layouts.footer', $footerData);

        if ($orientation === 'landscape') {
            $builder->landscape();
        }

        return $builder;
    }

    private function resolveFormat(string $paper): Format|string
    {
        return match ($paper) {
            'letter' => Format::Letter,
            'legal' => Format::Legal,
            'a3' => Format::A3,
            default => Format::A4,
        };
    }
}
