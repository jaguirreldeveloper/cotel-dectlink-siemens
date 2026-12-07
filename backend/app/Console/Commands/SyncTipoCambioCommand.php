<?php

namespace App\Console\Commands;

use App\Models\TipoCambio;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

class SyncTipoCambioCommand extends Command
{
    protected $signature = 'servidumbre:sync-tipo-cambio {--url= : URL JSON del tipo de cambio (opcional)}';

    protected $description = 'Sincroniza el tipo de cambio USD/BOB desde una fuente externa configurable';

    public function handle(): int
    {
        $url = (string) ($this->option('url') ?: config('services.tipo_cambio.url') ?: env('TIPO_CAMBIO_URL', 'https://www.bcb.gob.bo/librerias/indicadores/otras/ultimo.php'));

        try {
            $response = Http::timeout(10)->acceptJson()->get($url);
        } catch (\Throwable $e) {
            $this->warn('No se pudo consultar tipo de cambio: '.$e->getMessage());
            return self::SUCCESS;
        }

        if (! $response->ok()) {
            $this->warn('Respuesta no válida al consultar tipo de cambio: HTTP '.$response->status());
            return self::SUCCESS;
        }

        $payload = $response->json();
        if (! is_array($payload)) {
            $this->warn('La respuesta de tipo de cambio no es JSON válido.');
            return self::SUCCESS;
        }

        [$compra, $venta] = $this->extractRates($payload);
        $ref = $venta ?? $compra;
        if (! $ref || $ref <= 0) {
            $this->warn('No se encontró tasa USD/BOB en la respuesta.');
            return self::SUCCESS;
        }

        $fecha = now()->toDateString();
        $tc = TipoCambio::updateOrCreate(
            ['fecha' => $fecha, 'moneda_origen' => 'USD', 'moneda_destino' => 'BOB'],
            [
                'tasa' => $ref,
                'tasa_compra' => $compra,
                'tasa_venta' => $venta ?? $ref,
                'fuente' => 'BCB',
                'activo' => true,
            ]
        );

        $this->info("Tipo de cambio sincronizado ({$tc->fecha?->toDateString()}): compra=".($tc->tasa_compra ?? '-')." venta=".($tc->tasa_venta ?? '-'));

        return self::SUCCESS;
    }

    /**
     * @param array<mixed> $payload
     * @return array{0: float|null, 1: float|null}
     */
    private function extractRates(array $payload): array
    {
        $flat = $this->flatten($payload);
        $compra = $this->firstNumeric($flat, ['compra', 'buy', 'tasa_compra', 'official_buy']);
        $venta = $this->firstNumeric($flat, ['venta', 'sell', 'tasa_venta', 'official_sell', 'tasa', 'rate']);
        return [$compra, $venta];
    }

    /**
     * @param array<mixed> $payload
     * @return array<string,mixed>
     */
    private function flatten(array $payload): array
    {
        $out = [];
        foreach ($payload as $k => $v) {
            if (is_array($v)) {
                foreach ($this->flatten($v) as $kk => $vv) {
                    $out[(string) $kk] = $vv;
                }
            } else {
                $out[(string) $k] = $v;
            }
        }
        return $out;
    }

    /**
     * @param array<string,mixed> $flat
     * @param array<int,string> $keys
     */
    private function firstNumeric(array $flat, array $keys): ?float
    {
        foreach ($keys as $key) {
            foreach ($flat as $k => $v) {
                if (strtolower($k) !== $key) {
                    continue;
                }
                $n = $this->toFloat($v);
                if ($n !== null && $n > 0) {
                    return $n;
                }
            }
        }
        return null;
    }

    private function toFloat(mixed $v): ?float
    {
        if (is_numeric($v)) {
            return (float) $v;
        }
        if (is_string($v)) {
            $clean = str_replace([',', ' '], ['.', ''], trim($v));
            if (is_numeric($clean)) {
                return (float) $clean;
            }
        }
        return null;
    }
}
