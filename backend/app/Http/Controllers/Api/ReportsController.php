<?php

namespace App\Http\Controllers\Api;

use App\Domains\Subscriber\Queries\SubscriberQuery;
use App\Domains\Subscriber\Resources\SubscriberRow;
use App\Http\Controllers\Controller;
use App\Models\ContratoServidumbre;
use App\Services\Pdf\CotelPdfService;
use App\Support\OperatorToken;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class ReportsController extends Controller
{
    public function celdasPdf(Request $request, CotelPdfService $pdfService): Response
    {
        $estado = trim((string) $request->query('estado', ''));
        $energia = trim((string) $request->query('energia', ''));
        $municipio = trim((string) $request->query('municipio', ''));
        $busqueda = trim((string) $request->query('busqueda', ''));
        $vista = (string) $request->query('vista', 'general') === 'tecnica' ? 'tecnica' : 'general';

        $rows = DB::select('
            SELECT c.*, s.nombre AS subcentral_nombre, z.nombre AS zona_nombre,
                   (SELECT COUNT(*) FROM abonados_lineas al WHERE al.id_celda = c.id) AS usuarios_actuales
            FROM celdas c
            LEFT JOIN subcentrales s ON s.id = c.id_subcentral
            LEFT JOIN zonas z ON z.id = c.zona_id
            ORDER BY c.municipio ASC, c.numero_celda ASC, c.id ASC
        ');

        $q = mb_strtolower($busqueda);
        $cells = [];
        foreach ($rows as $row) {
            if ($estado !== '' && (string) $row->estado !== $estado) {
                continue;
            }
            if ($energia !== '' && (string) $row->estado_energia !== $energia) {
                continue;
            }
            if ($municipio !== '' && (string) ($row->municipio ?? '') !== $municipio) {
                continue;
            }
            if ($q !== '') {
                $hay = mb_strtolower(implode(' ', array_filter([
                    $row->codigo ?? null,
                    $row->nombre ?? null,
                    $row->municipio ?? null,
                    $row->zona_nombre ?? null,
                    $row->subcentral_nombre ?? null,
                ], fn ($v) => $v !== null && $v !== '')));
                if (! str_contains($hay, $q)) {
                    continue;
                }
            }

            $rangos = is_string($row->rangos_numeracion)
                ? (json_decode($row->rangos_numeracion, true) ?: [])
                : ($row->rangos_numeracion ?? []);

            $cells[] = [
                'id' => (int) $row->id,
                'codigo' => $row->codigo,
                'nombre' => $row->nombre,
                'estado' => $row->estado,
                'estadoEnergia' => $row->estado_energia,
                'municipio' => $row->municipio,
                'zona' => $row->zona_nombre ?? null,
                'nombreSubcentral' => $row->subcentral_nombre ?? null,
                'capacidadCanales' => $row->capacidad_canales !== null ? (int) $row->capacidad_canales : null,
                'capacidadAbonadosPrevista' => $row->capacidad_abonados_prevista !== null ? (int) $row->capacidad_abonados_prevista : null,
                'usuariosActuales' => (int) $row->usuarios_actuales,
                'latitud' => $row->latitud !== null ? (float) $row->latitud : null,
                'longitud' => $row->longitud !== null ? (float) $row->longitud : null,
                'codigoDpi' => $row->codigo_dpi,
                'numeroMedidor' => $row->numero_medidor,
                'resistenciaTierraOhm' => $row->resistencia_tierra_ohm !== null ? (float) $row->resistencia_tierra_ohm : null,
                'rangosNumeracion' => is_array($rangos) ? $rangos : [],
            ];
        }

        $filters = array_values(array_filter([
            $estado !== '' ? 'Estado: '.$this->etiquetaEstado($estado) : null,
            $energia !== '' ? 'Energía: '.$this->etiquetaEnergia($energia) : null,
            $municipio !== '' ? 'Municipio: '.$municipio : null,
            $busqueda !== '' ? 'Búsqueda: '.$busqueda : null,
            'Vista: '.($vista === 'tecnica' ? 'Técnica' : 'General'),
        ]));

        $operador = OperatorToken::resolve($request);
        $response = $pdfService->generate([
            'view' => 'pdf.reports.celdas',
            'filename' => 'COTEL-DECTlink-Reporte-Celdas-'.now()->timezone('America/La_Paz')->format('Ymd-His').'.pdf',
            'disposition' => 'inline',
            'paper' => 'a4',
            'orientation' => $vista === 'tecnica' ? 'landscape' : 'landscape',
            'header' => [
                'module' => 'Centro de Reportes',
                'title' => 'Reporte de Celdas RFP (filtrado)',
                'code' => $vista,
                'id' => count($cells),
            ],
            'meta' => [
                'generated_by' => $operador?->email,
                'generated_at' => now()->timezone('America/La_Paz'),
                'classification' => 'COTEL DECTlink — Uso interno',
                'filters' => $filters,
            ],
            'data' => [
                'cells' => $cells,
                'vista' => $vista,
                'total' => count($cells),
            ],
        ]);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');

        return $response;
    }

    public function abonadosPdf(Request $request, CotelPdfService $pdfService): Response
    {
        $zona = trim((string) $request->query('zona', ''));
        $celda = trim((string) $request->query('celda', ''));
        $estado = trim((string) $request->query('estado', ''));
        $busqueda = trim((string) $request->query('busqueda', ''));

        $rows = array_map(SubscriberRow::toListRow(...), SubscriberQuery::all());
        $q = mb_strtolower($busqueda);
        $filtered = [];
        foreach ($rows as $r) {
            $rZona = (string) ($r['zona'] ?? '');
            $rCeldaId = (string) ($r['celdaId'] ?? '');
            $rCeldaNombre = (string) ($r['celdaNombre'] ?? '');
            $rEstadoOp = (string) ($r['estadoOperativo'] ?? '');

            if ($zona !== '' && $rZona !== $zona) {
                continue;
            }
            if ($celda !== '' && $rCeldaId !== $celda && $rCeldaNombre !== $celda) {
                continue;
            }
            if ($estado !== '' && $rEstadoOp !== $estado) {
                continue;
            }
            if ($q !== '') {
                $hay = mb_strtolower(implode(' ', array_filter([
                    (string) ($r['nro'] ?? ''),
                    $r['numero'] ?? null,
                    $r['nombre'] ?? null,
                    $r['direccion'] ?? null,
                    $rCeldaId,
                    $rCeldaNombre,
                    $rZona,
                ], fn ($v) => $v !== null && $v !== '')));
                if (! str_contains($hay, $q)) {
                    continue;
                }
            }
            $filtered[] = $r;
        }

        $filters = array_values(array_filter([
            $zona !== '' ? 'Zona: '.$zona : null,
            $celda !== '' ? 'Celda: '.$celda : null,
            $estado !== '' ? 'Estado: '.$estado : null,
            $busqueda !== '' ? 'Búsqueda: '.$busqueda : null,
        ]));

        $operador = OperatorToken::resolve($request);
        $response = $pdfService->generate([
            'view' => 'pdf.reports.abonados',
            'filename' => 'COTEL-DECTlink-Reporte-Abonados-'.now()->timezone('America/La_Paz')->format('Ymd-His').'.pdf',
            'disposition' => 'inline',
            'paper' => 'a4',
            'orientation' => 'landscape',
            'header' => [
                'module' => 'Centro de Reportes',
                'title' => 'Reporte de Abonados (filtrado)',
                'code' => 'ABONADOS',
                'id' => count($filtered),
            ],
            'meta' => [
                'generated_by' => $operador?->email,
                'generated_at' => now()->timezone('America/La_Paz'),
                'classification' => 'COTEL DECTlink — Uso interno',
                'filters' => $filters,
            ],
            'data' => [
                'rows' => $filtered,
                'total' => count($filtered),
            ],
        ]);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');

        return $response;
    }

    public function auditoriaPdf(Request $request, CotelPdfService $pdfService): Response
    {
        $desde = trim((string) $request->query('desde', ''));
        $hasta = trim((string) $request->query('hasta', ''));
        $tecnico = trim((string) $request->query('tecnico', ''));
        $busqueda = trim((string) $request->query('busqueda', ''));

        $where = [];
        $bindings = [];
        if ($desde !== '') {
            $where[] = '"timestamp" >= ?';
            $bindings[] = CarbonImmutable::parse($desde.' 00:00:00', 'America/La_Paz')->utc()->toDateTimeString();
        }
        if ($hasta !== '') {
            $where[] = '"timestamp" <= ?';
            $bindings[] = CarbonImmutable::parse($hasta.' 23:59:59', 'America/La_Paz')->utc()->toDateTimeString();
        }
        if ($tecnico !== '') {
            $where[] = 'LOWER(COALESCE(tecnico, \'\')) LIKE ?';
            $bindings[] = '%'.mb_strtolower($tecnico).'%';
        }
        $sqlWhere = $where !== [] ? 'WHERE '.implode(' AND ', $where) : '';

        $rows = DB::select('
            SELECT id, abonado_nro, estado_anterior, nuevo_estado, detalle, tecnico, "timestamp"
            FROM bitacora
            '.$sqlWhere.'
            ORDER BY "timestamp" DESC
            LIMIT 2000
        ', $bindings);

        $q = mb_strtolower($busqueda);
        $logs = [];
        foreach ($rows as $row) {
            $mapped = [
                'id' => (int) $row->id,
                'abonadoNro' => (int) $row->abonado_nro,
                'estadoAnterior' => $row->estado_anterior,
                'nuevoEstado' => $row->nuevo_estado,
                'detalle' => $row->detalle,
                'tecnico' => $row->tecnico,
                'timestamp' => CarbonImmutable::parse($row->timestamp)->toIso8601String(),
            ];
            if ($q !== '') {
                $hay = mb_strtolower(implode(' ', array_filter([
                    (string) $mapped['abonadoNro'],
                    $mapped['estadoAnterior'],
                    $mapped['nuevoEstado'],
                    $mapped['detalle'],
                    $mapped['tecnico'],
                ], fn ($v) => $v !== null && $v !== '')));
                if (! str_contains($hay, $q)) {
                    continue;
                }
            }
            $logs[] = $mapped;
        }

        $filters = array_values(array_filter([
            $desde !== '' ? 'Desde: '.$desde : null,
            $hasta !== '' ? 'Hasta: '.$hasta : null,
            $tecnico !== '' ? 'Técnico: '.$tecnico : null,
            $busqueda !== '' ? 'Búsqueda: '.$busqueda : null,
        ]));

        $operador = OperatorToken::resolve($request);
        $response = $pdfService->generate([
            'view' => 'pdf.reports.auditoria',
            'filename' => 'COTEL-DECTlink-Reporte-Auditoria-'.now()->timezone('America/La_Paz')->format('Ymd-His').'.pdf',
            'disposition' => 'inline',
            'paper' => 'a4',
            'orientation' => 'landscape',
            'header' => [
                'module' => 'Centro de Reportes',
                'title' => 'Reporte de Auditoría',
                'code' => 'AUDITORIA',
                'id' => count($logs),
            ],
            'meta' => [
                'generated_by' => $operador?->email,
                'generated_at' => now()->timezone('America/La_Paz'),
                'classification' => 'COTEL DECTlink — Uso interno',
                'filters' => $filters,
            ],
            'data' => [
                'rows' => $logs,
                'total' => count($logs),
            ],
        ]);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');

        return $response;
    }

    private function etiquetaEstado(string $estado): string
    {
        return match ($estado) {
            'ACTIVA' => 'Activa',
            'EN_PLANIFICACION' => 'En planificación',
            'INACTIVA' => 'Inactiva',
            'EN_MANTENIMIENTO' => 'En mantenimiento',
            'FUERA_SERVICIO' => 'Fuera de servicio',
            'DADA_DE_BAJA' => 'Dada de baja',
            default => $estado,
        };
    }

    private function etiquetaEnergia(string $estado): string
    {
        return match ($estado) {
            'OK' => 'OK',
            'SIN_ENERGIA' => 'Sin energía',
            'EN_BATERIA' => 'En batería',
            'DESCONOCIDO' => 'Desconocido',
            default => $estado,
        };
    }

    public function servidumbresPdf(Request $request, CotelPdfService $pdfService): Response
    {
        $items = ContratoServidumbre::query()
            ->with('celda:id,codigo,nombre')
            ->orderBy('fecha_fin')
            ->limit(1000)
            ->get();

        $resumen = [
            'vigentes' => ContratoServidumbre::where('estado', 'VIGENTE')->count(),
            'por_vencer_30' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(30)->endOfDay()])->count(),
            'por_vencer_90' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(90)->endOfDay()])->count(),
            'monto_mensual_vigente' => (float) ContratoServidumbre::where('estado', 'VIGENTE')->where('modalidad_pago', 'MENSUAL')->selectRaw('COALESCE(SUM(COALESCE(monto_bob_referencial, monto)),0) as total')->value('total'),
        ];

        $operador = OperatorToken::resolve($request);
        $response = $pdfService->generate([
            'view' => 'pdf.reports.servidumbres',
            'filename' => 'COTEL-DECTlink-Reporte-Servidumbres-'.now()->timezone('America/La_Paz')->format('Ymd-His').'.pdf',
            'disposition' => 'inline',
            'paper' => 'a4',
            'orientation' => 'landscape',
            'header' => [
                'module' => 'Centro de Reportes',
                'title' => 'Reporte de Servidumbre y Contratos',
                'code' => 'servidumbres',
                'id' => $items->count(),
            ],
            'meta' => [
                'generated_by' => $operador?->email,
                'generated_at' => now()->timezone('America/La_Paz'),
                'classification' => 'COTEL DECTlink - Uso interno',
            ],
            'data' => [
                'items' => $items,
                'resumen' => $resumen,
                'total' => $items->count(),
            ],
        ]);
        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');

        return $response;
    }
}
