<?php

namespace App\Support;

use App\Domains\Subscriber\Actions\UpdateSubscriberCoordinates;
use App\Models\Cell;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Carga masiva de coordenadas reales de celdas y abonados desde CSV. */
final class CoordinateImportService
{
    private const PRECISIONES = [
        'SIN_DATO', 'CENTROIDE_ZONA', 'CATASTRO_ESTIMADO',
        'CALIBRADO_MAPA', 'GPS_CAMPO_ALTA', 'GEOCODIFICADO',
    ];

    public const TIPO_CELDAS = 'celdas';

    public const TIPO_ABONADOS = 'abonados';

    /**
     * @return array{tipo: string, filas: list<array<string, mixed>>, conteo: array<string, int>}
     */
    public function preview(string $tipo, string $csv): array
    {
        $tipo = $this->validarTipo($tipo);
        $filas = [];
        $vistos = [];
        $conteo = ['ACTUALIZAR' => 0, 'SIN_CAMBIOS' => 0, 'RECHAZADO' => 0];

        $registros = $this->parsear($csv);
        if ($registros === []) {
            throw new RuntimeException('El CSV no contiene filas de datos.');
        }

        foreach ($registros as $registro) {
            $identificador = $this->identificador($registro);
            $lat = $this->numero($registro['latitud'] ?? $registro['lat'] ?? null);
            $lng = $this->numero($registro['longitud'] ?? $registro['lng'] ?? null);
            $precision = strtoupper(trim((string) ($registro['precision_gps'] ?? 'CALIBRADO_MAPA')));

            $motivo = null;
            if ($identificador === '' || $lat === null || $lng === null) {
                $motivo = 'Faltan identificador, latitud o longitud.';
            } elseif ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                $motivo = 'Coordenadas fuera de rango.';
            } elseif (! in_array($precision, self::PRECISIONES, true)) {
                $motivo = 'Precisión no válida.';
            } elseif (isset($vistos[$identificador])) {
                $motivo = 'Identificador duplicado en el archivo.';
            }

            $vistos[$identificador] = true;

            $actual = $motivo === null ? $this->buscarActual($tipo, $registro, $identificador) : null;
            if ($motivo === null && $actual === null) {
                $motivo = 'No existe esa celda o abonado en la base de datos.';
            }

            if ($motivo !== null) {
                $accion = 'RECHAZADO';
            } elseif (abs((float) $actual->lat - $lat) < 0.000001 && abs((float) $actual->lng - $lng) < 0.000001) {
                $accion = 'SIN_CAMBIOS';
            } else {
                $accion = 'ACTUALIZAR';
            }

            $conteo[$accion]++;
            $filas[] = [
                'identificador' => $identificador,
                'nombre' => (string) ($registro['nombre'] ?? $registro['nombre_completo'] ?? ''),
                'latActual' => $actual !== null && $actual->lat !== null ? (float) $actual->lat : null,
                'lngActual' => $actual !== null && $actual->lng !== null ? (float) $actual->lng : null,
                'lat' => $lat,
                'lng' => $lng,
                'precisionGps' => $precision,
                'accion' => $accion,
                'motivo' => $motivo,
            ];
        }

        return ['tipo' => $tipo, 'filas' => $filas, 'conteo' => $conteo];
    }

    /**
     * @return array{tipo: string, aplicadas: int, sinCambios: int, rechazadas: int}
     */
    public function apply(string $tipo, string $csv): array
    {
        $preview = $this->preview($tipo, $csv);
        $aplicadas = 0;

        DB::transaction(function () use ($preview, &$aplicadas): void {
            foreach ($preview['filas'] as $fila) {
                if ($fila['accion'] !== 'ACTUALIZAR') {
                    continue;
                }

                if ($preview['tipo'] === self::TIPO_CELDAS) {
                    $this->actualizarCelda($fila['identificador'], $fila['lat'], $fila['lng']);
                } else {
                    $this->actualizarAbonado($fila['identificador'], $fila['lat'], $fila['lng'], $fila['precisionGps']);
                }

                $aplicadas++;
            }
        });

        return [
            'tipo' => $preview['tipo'],
            'aplicadas' => $aplicadas,
            'sinCambios' => $preview['conteo']['SIN_CAMBIOS'],
            'rechazadas' => $preview['conteo']['RECHAZADO'],
        ];
    }

    /** @return array{celdas: int, abonados: int, sinDato: int, estimadas: int, reales: int, fueraRadio: int} */
    public function status(): array
    {
        return [
            'celdas' => (int) DB::table('celdas')->whereNotNull('latitud')->whereNotNull('longitud')->count(),
            'abonados' => (int) DB::table('abonados_lineas')->whereNotNull('lat')->whereNotNull('lng')->count(),
            'sinDato' => (int) DB::table('abonados_lineas')->whereNull('lat')->orWhereNull('lng')->count(),
            'estimadas' => (int) DB::table('abonados_lineas')->whereIn('precision_gps', ['CENTROIDE_ZONA', 'CATASTRO_ESTIMADO'])->count(),
            'reales' => (int) DB::table('abonados_lineas')->whereIn('precision_gps', ['CALIBRADO_MAPA', 'GPS_CAMPO_ALTA', 'GEOCODIFICADO'])->count(),
            'fueraRadio' => (int) DB::table('abonados_lineas as a')
                ->join('celdas as c', 'c.id', '=', 'a.id_celda')
                ->whereRaw('a.distancia_km > COALESCE(c.radio_cobertura_km, 2.5)')
                ->count(),
        ];
    }

    /** @return array{recalculadas: int, protegidas: int} */
    public function recalcular(): array
    {
        $recalculadas = 0;
        $protegidas = (int) DB::table('abonados_lineas')
            ->whereIn('precision_gps', ['CALIBRADO_MAPA', 'GPS_CAMPO_ALTA', 'GEOCODIFICADO'])
            ->count();

        $filas = DB::table('abonados_lineas as a')
            ->join('celdas as c', 'c.id', '=', 'a.id_celda')
            ->select(
                'a.nro',
                'a.numero_telefono',
                'a.zona_origen',
                'c.latitud as celda_lat',
                'c.longitud as celda_lng',
                'c.radio_cobertura_km as radio_km'
            )
            ->where(function ($consulta): void {
                $consulta->whereIn('a.precision_gps', ['SIN_DATO', 'CENTROIDE_ZONA', 'CATASTRO_ESTIMADO']);
            })
            ->get();

        DB::transaction(function () use ($filas, &$recalculadas): void {
            foreach ($filas as $fila) {
                if ($fila->celda_lat === null || $fila->celda_lng === null) {
                    continue;
                }

                $coordenadas = SubscriberGeocoder::calcular([
                    'nro' => (int) $fila->nro,
                    'numero' => (string) $fila->numero_telefono,
                    'zona' => $fila->zona_origen,
                    'celda_lat' => (float) $fila->celda_lat,
                    'celda_lng' => (float) $fila->celda_lng,
                    'radio_km' => (float) $fila->radio_km,
                ]);

                DB::table('abonados_lineas')->where('nro', $fila->nro)->update([
                    'lat' => $coordenadas['lat'],
                    'lng' => $coordenadas['lng'],
                    'distancia_km' => $coordenadas['distancia_km'],
                    'azimut_grados' => $coordenadas['azimut_grados'],
                    'precision_gps' => $coordenadas['precision_gps'],
                    'updated_at' => now(),
                ]);

                $recalculadas++;
            }
        });

        return ['recalculadas' => $recalculadas, 'protegidas' => $protegidas];
    }

    private function validarTipo(string $tipo): string
    {
        $tipo = strtolower(trim($tipo));
        if (! in_array($tipo, [self::TIPO_CELDAS, self::TIPO_ABONADOS], true)) {
            throw new RuntimeException('El tipo debe ser "celdas" o "abonados".');
        }

        return $tipo;
    }

    /** @return list<array<string, string>> */
    private function parsear(string $csv): array
    {
        $lineas = preg_split('/\r\n|\n|\r/', trim($csv)) ?: [];
        if ($lineas === []) {
            return [];
        }

        $cabecera = $this->separar((string) $lineas[0]);
        $normalizar = fn (string $valor): string => strtolower(str_replace([' ', '-'], '_', trim($valor)));
        $cabecera = array_map($normalizar, $cabecera);

        $registros = [];
        foreach (array_slice($lineas, 1) as $linea) {
            $valores = $this->separar((string) $linea);
            if (count($valores) < 3) {
                continue;
            }
            $registros[] = array_combine($cabecera, array_slice($valores, 0, count($cabecera))) ?: [];
        }

        return $registros;
    }

    /** @return list<string> */
    private function separar(string $linea): array
    {
        $separador = str_contains($linea, ';') ? ';' : ',';
        $campos = str_getcsv($linea, $separador, '"', '\\');

        return array_map(fn ($valor): string => trim((string) $valor), $campos);
    }

    /** @param array<string, string> $registro */
    private function identificador(array $registro): string
    {
        foreach (['id', 'codigo', 'nro', 'numero_telefono', 'numero'] as $clave) {
            if (isset($registro[$clave]) && trim((string) $registro[$clave]) !== '') {
                return trim((string) $registro[$clave]);
            }
        }

        return '';
    }

    private function numero(mixed $valor): ?float
    {
        if ($valor === null || trim((string) $valor) === '') {
            return null;
        }

        $normalizado = str_replace(',', '.', trim((string) $valor));

        return is_numeric($normalizado) ? (float) $normalizado : null;
    }

    /** @param array<string, string> $registro */
    private function buscarActual(string $tipo, array $registro, string $identificador): ?object
    {
        if ($tipo === self::TIPO_CELDAS) {
            if (ctype_digit($identificador)) {
                return DB::table('celdas')->where('id', (int) $identificador)->first(['latitud AS lat', 'longitud AS lng']);
            }

            return DB::table('celdas')->where('codigo', $identificador)->first(['latitud AS lat', 'longitud AS lng']);
        }

        if (ctype_digit($identificador)) {
            return DB::table('abonados_lineas')->where('nro', (int) $identificador)->first(['lat', 'lng'])
                ?? DB::table('abonados_lineas')->where('numero_telefono', $identificador)->first(['lat', 'lng']);
        }

        return DB::table('abonados_lineas')->where('numero_telefono', $identificador)->first(['lat', 'lng']);
    }

    private function actualizarCelda(string $identificador, float $lat, float $lng): void
    {
        $consulta = DB::table('celdas');
        if (ctype_digit($identificador)) {
            $consulta->where('id', (int) $identificador);
        } else {
            $consulta->where('codigo', $identificador);
        }

        $celda = (clone $consulta)->first(['id', 'latitud', 'longitud']);
        $antes = [
            'latitud' => $celda?->latitud,
            'longitud' => $celda?->longitud,
        ];

        $consulta->update(['latitud' => $lat, 'longitud' => $lng, 'updated_at' => now()]);

        CeldaBitacora::modificar(
            Cell::query()->findOrFail((int) ($celda?->id ?? 0)),
            $antes,
            null
        );
    }

    private function actualizarAbonado(string $identificador, float $lat, float $lng, string $precision): void
    {
        $nro = ctype_digit($identificador)
            ? (int) $identificador
            : (int) DB::table('abonados_lineas')->where('numero_telefono', $identificador)->value('nro');

        if ($nro === 0) {
            return;
        }

        (new UpdateSubscriberCoordinates)($nro, $lat, $lng, $precision, 'Carga de coordenadas');
    }
}
