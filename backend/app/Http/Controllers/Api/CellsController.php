<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cell;
use App\Models\Zone;
use App\Services\Pdf\CotelPdfService;
use App\Support\CeldaBitacora;
use App\Support\CellBatchGenerator;
use App\Support\CellCatalog;
use App\Support\CellNumberingRanges;
use App\Support\CellStateMachine;
use App\Support\OperatorToken;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use OpenApi\Attributes as OA;
use Symfony\Component\HttpFoundation\Response;

/**
 * Estaciones base Siemens DECTlink (paridad con select().from(celdas) de Drizzle):
 * claves camelCase tal y como las consume CeldasTable en la UI.
 */
class CellsController extends Controller
{
    /**
     * PATCH /api/cells/{id}/subcentral — asigna la subcentral de servicio de la RFP.
     * `id_subcentral: null` desasigna (p. ej. en un traslado de red).
     */
    #[OA\Patch(path: '/api/cells/{id}/subcentral', tags: ['Infraestructura'], summary: 'Asignar subcentral a celda RFP (SUPERADMIN/ADMIN)')]
    #[OA\Parameter(name: 'id', in: 'path', required: true, schema: new OA\Schema(type: 'integer'))]
    #[OA\RequestBody(required: true, content: new OA\JsonContent(properties: [
        new OA\Property(property: 'id_subcentral', type: 'integer', nullable: true),
    ]))]
    #[OA\Response(response: 200, description: 'Subcentral asignada')]
    public function asignarSubcentral(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'id_subcentral' => ['nullable', 'integer', Rule::exists('subcentrales', 'id')],
        ]);

        $cell = Cell::query()->findOrFail($id);
        $antes = $cell->id_subcentral;

        $operador = OperatorToken::resolve($request);

        $cell->id_subcentral = $validated['id_subcentral'] ?? null;
        $cell->save();

        CeldaBitacora::modificar($cell, ['id_subcentral' => $antes], $operador?->id);

        return response()->json([
            'message' => 'Subcentral asignada a la celda exitosamente.',
            'celda' => [
                'id' => $cell->id,
                'codigo' => $cell->codigo,
                'nombre' => $cell->nombre,
                'idSubcentral' => $cell->id_subcentral,
                'updatedAt' => $cell->updated_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * GET /api/cells/{id}/historial-estados — línea de tiempo del ciclo de
     * vida, derivada de la bitácora (sin duplicar información).
     */
    public function historialEstados(int $id): JsonResponse
    {
        $entradas = json_decode($this->bitacora($id)->getContent(), true) ?: [];
        $historial = [];

        foreach ($entradas as $entrada) {
            $payload = $entrada['payload'] ?? [];
            $despues = $payload['despues'] ?? null;
            if (! is_array($despues) || ! isset($despues['estado'])) {
                continue;
            }
            $historial[] = [
                'estado' => (string) $despues['estado'],
                'fecha' => $entrada['createdAt'] ?? null,
                'accion' => $entrada['accion'] ?? null,
                'operador' => $entrada['operador'] ?? null,
                'motivo' => $payload['motivo'] ?? ($despues['motivo_estado'] ?? null),
            ];
        }

        return response()->json(array_reverse($historial));
    }

    /**
     * GET /api/cells/{id}/pdf — ficha técnica RFP en PDF (institucional).
     */
    public function pdfFicha(Request $request, int $id, CotelPdfService $pdfService): Response
    {
        $row = DB::selectOne('
            SELECT c.*, s.nombre AS subcentral_nombre, z.nombre AS zona_nombre,
                   (SELECT COUNT(*) FROM abonados_lineas al WHERE al.id_celda = c.id) AS usuarios_actuales
            FROM celdas c
            LEFT JOIN subcentrales s ON s.id = c.id_subcentral
            LEFT JOIN zonas z ON z.id = c.zona_id
            WHERE c.id = ?
            LIMIT 1
        ', [$id]);

        if ($row === null) {
            abort(404, 'Celda no encontrada.');
        }

        $cell = [
            'id' => (int) $row->id,
            'codigo' => $row->codigo,
            'nombre' => $row->nombre,
            'tecnologia' => $row->tecnologia,
            'descripcion' => $row->descripcion,
            'rfpModelo' => $row->rfp_modelo,
            'bandaFrecuencia' => $row->banda_frecuencia,
            'capacidadCanales' => $row->capacidad_canales !== null ? (int) $row->capacidad_canales : null,
            'radioCoberturaKm' => $row->radio_cobertura_km !== null ? (float) $row->radio_cobertura_km : null,
            'latitud' => $row->latitud !== null ? (float) $row->latitud : null,
            'longitud' => $row->longitud !== null ? (float) $row->longitud : null,
            'idSubcentral' => $row->id_subcentral !== null ? (int) $row->id_subcentral : null,
            'nombreSubcentral' => $row->subcentral_nombre ?? null,
            'departamento' => $row->departamento,
            'municipio' => $row->municipio,
            'zonaId' => $row->zona_id !== null ? (int) $row->zona_id : null,
            'zona' => $row->zona_nombre ?? null,
            'direccion' => $row->direccion,
            'capacidadAbonadosPrevista' => $row->capacidad_abonados_prevista !== null ? (int) $row->capacidad_abonados_prevista : null,
            'usuariosActuales' => (int) $row->usuarios_actuales,
            'estado' => $row->estado,
            'estadoEnergia' => $row->estado_energia,
            'numeroCelda' => $row->numero_celda !== null ? (int) $row->numero_celda : null,
            'fechaEstado' => $row->fecha_estado !== null ? CarbonImmutable::parse($row->fecha_estado)->toIso8601String() : null,
            'motivoEstado' => $row->motivo_estado,
            'codigoDpi' => $row->codigo_dpi,
            'numeroMedidor' => $row->numero_medidor,
            'resistenciaTierraOhm' => $row->resistencia_tierra_ohm !== null ? (float) $row->resistencia_tierra_ohm : null,
            'rangosNumeracion' => is_string($row->rangos_numeracion)
                ? (json_decode($row->rangos_numeracion, true) ?: [])
                : ($row->rangos_numeracion ?? []),
            'corrienteFlotanteA' => $row->corriente_flotante_a !== null ? (float) $row->corriente_flotante_a : null,
            'corrienteCargaA' => $row->corriente_carga_a !== null ? (float) $row->corriente_carga_a : null,
            'observaciones' => $row->observaciones,
            'activo' => (bool) $row->activo,
            'createdAt' => CarbonImmutable::parse($row->created_at)->toIso8601String(),
            'updatedAt' => CarbonImmutable::parse($row->updated_at)->toIso8601String(),
        ];

        $operador = OperatorToken::resolve($request);
        $codigo = is_string($cell['codigo']) && trim($cell['codigo']) !== '' ? $cell['codigo'] : 'RFP-'.$cell['id'];
        $filename = 'COTEL-DECTlink-Ficha-'.$codigo.'.pdf';

        $response = $pdfService->generate([
            'view' => 'pdf.rfp.cell-sheet',
            'filename' => $filename,
            'disposition' => 'inline',
            'paper' => 'a4',
            'orientation' => 'portrait',
            'header' => [
                'system' => 'COTEL R.L. — Siemens DECTlink',
                'module' => 'Panel de Celdas RFP',
                'title' => 'Ficha de celda: '.($cell['nombre'] ?? $codigo),
                'code' => $codigo,
                'id' => $cell['id'],
            ],
            'meta' => [
                'generated_by' => $operador?->email,
                'generated_at' => now()->timezone('America/La_Paz'),
                'classification' => 'COTEL DECTlink — Uso interno',
            ],
            'data' => [
                'cell' => $cell,
            ],
        ]);

        $response->headers->set('Cache-Control', 'private, no-store, max-age=0');

        return $response;
    }

    /**
     * PATCH /api/cells/{id}/estado — transición controlada del ciclo de vida.
     * Cada cambio queda en la bitácora; las celdas de baja/retiro no se borran.
     */
    public function cambiarEstado(Request $request, int $id): JsonResponse
    {
        $cell = Cell::query()->findOrFail($id);
        $validado = $request->validate([
            'estado' => ['required', Rule::in(CellStateMachine::ESTADOS)],
            'estado_energia' => ['nullable', Rule::in(CellStateMachine::ESTADOS_ENERGIA)],
            'motivo' => ['nullable', 'string', 'max:255'],
            'fecha' => ['nullable', 'date'],
        ]);

        $desde = $cell->estado;
        $hasta = (string) $validado['estado'];
        $energia = (string) ($validado['estado_energia'] ?? ($hasta === CellStateMachine::EN_SERVICIO
            ? CellStateMachine::ENCENDIDA
            : CellStateMachine::APAGADA));
        if (! CellStateMachine::energiaValida($hasta, $energia)) {
            return response()->json([
                'message' => "Estado eléctrico {$energia} no válido para {$hasta}.",
                'estados_energia' => CellStateMachine::ESTADOS_ENERGIA,
            ], 422);
        }
        if (! CellStateMachine::puede($desde, $hasta)) {
            return response()->json([
                'message' => "Transición de estado no permitida: {$desde} → {$hasta}.",
                'destinos' => CellStateMachine::destinos($desde),
            ], 422);
        }

        $operador = OperatorToken::resolve($request);
        if (CellStateMachine::requiereJefatura($desde, $hasta) && $operador?->rolCanonico() !== 'SUPERADMIN') {
            return response()->json([
                'message' => 'La reactivación de una celda de baja/retiro requiere SUPERADMIN.',
            ], 403);
        }

        $antes = $cell->toArray();
        $cell->estado = $hasta;
        $cell->estado_energia = $energia;
        $cell->fecha_estado = $validado['fecha'] ?? now();
        $cell->motivo_estado = $validado['motivo'] ?? null;
        $cell->activo = $hasta === CellStateMachine::EN_SERVICIO;
        $cell->save();

        if ($hasta === CellStateMachine::BAJA || $hasta === CellStateMachine::RETIRADA) {
            CeldaBitacora::desactivar($cell, $antes, $operador?->id);
        } else {
            CeldaBitacora::modificar($cell, $antes, $operador?->id);
        }

        return response()->json([
            'message' => "Celda actualizada a {$hasta}.",
            'celda' => [
                'id' => $cell->id,
                'estado' => $cell->estado,
                'estadoEnergia' => $cell->estado_energia,
                'numeroCelda' => $cell->numero_celda,
                'activo' => $cell->activo,
                'fechaEstado' => $cell->fecha_estado?->toIso8601String(),
                'updatedAt' => $cell->updated_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * GET /api/cells
     */
    public function index(Request $request): JsonResponse
    {
        $condiciones = [];
        $bindings = [];
        if ($request->filled('municipio')) {
            $condiciones[] = 'c.municipio = ?';
            $bindings[] = (string) $request->query('municipio');
        }
        if ($request->filled('estado')) {
            $condiciones[] = 'c.estado = ?';
            $bindings[] = (string) $request->query('estado');
        }
        if ($request->filled('numero')) {
            $condiciones[] = 'c.numero_celda = ?';
            $bindings[] = (int) $request->query('numero');
        }
        $where = $condiciones !== [] ? 'WHERE '.implode(' AND ', $condiciones) : '';

        try {
            $rows = DB::select('
                SELECT c.*, s.nombre AS subcentral_nombre, z.nombre AS zona_nombre,
                       (SELECT COUNT(*) FROM abonados_lineas al WHERE al.id_celda = c.id) AS usuarios_actuales
                FROM celdas c
                LEFT JOIN subcentrales s ON s.id = c.id_subcentral
                LEFT JOIN zonas z ON z.id = c.zona_id
                '.$where.'
                ORDER BY c.municipio ASC, c.numero_celda ASC, c.id ASC
            ', $bindings);

            return response()->json(array_map(fn (object $row): array => [
                'id' => (int) $row->id,
                'codigo' => $row->codigo,
                'nombre' => $row->nombre,
                'tecnologia' => $row->tecnologia,
                'descripcion' => $row->descripcion,
                'rfpModelo' => $row->rfp_modelo,
                'bandaFrecuencia' => $row->banda_frecuencia,
                'capacidadCanales' => $row->capacidad_canales !== null ? (int) $row->capacidad_canales : null,
                'radioCoberturaKm' => $row->radio_cobertura_km !== null ? (float) $row->radio_cobertura_km : null,
                'latitud' => $row->latitud !== null ? (float) $row->latitud : null,
                'longitud' => $row->longitud !== null ? (float) $row->longitud : null,
                'idSubcentral' => $row->id_subcentral !== null ? (int) $row->id_subcentral : null,
                'nombreSubcentral' => $row->subcentral_nombre ?? null,
                'departamento' => $row->departamento,
                'municipio' => $row->municipio,
                'zonaId' => $row->zona_id !== null ? (int) $row->zona_id : null,
                'zona' => $row->zona_nombre ?? null,
                'direccion' => $row->direccion,
                'capacidadAbonadosPrevista' => $row->capacidad_abonados_prevista !== null ? (int) $row->capacidad_abonados_prevista : null,
                'usuariosActuales' => (int) $row->usuarios_actuales,
                'estado' => $row->estado,
                'estadoEnergia' => $row->estado_energia,
                'numeroCelda' => $row->numero_celda !== null ? (int) $row->numero_celda : null,
                'fechaEstado' => $row->fecha_estado !== null ? CarbonImmutable::parse($row->fecha_estado)->toIso8601String() : null,
                'motivoEstado' => $row->motivo_estado,
                'codigoDpi' => $row->codigo_dpi,
                'numeroMedidor' => $row->numero_medidor,
                'resistenciaTierraOhm' => $row->resistencia_tierra_ohm !== null ? (float) $row->resistencia_tierra_ohm : null,
                'rangosNumeracion' => is_string($row->rangos_numeracion)
                    ? (json_decode($row->rangos_numeracion, true) ?: [])
                    : ($row->rangos_numeracion ?? []),
                'corrienteFlotanteA' => $row->corriente_flotante_a !== null ? (float) $row->corriente_flotante_a : null,
                'corrienteCargaA' => $row->corriente_carga_a !== null ? (float) $row->corriente_carga_a : null,
                'observaciones' => $row->observaciones,
                'activo' => (bool) $row->activo,
                'createdAt' => CarbonImmutable::parse($row->created_at)->toIso8601String(),
                'updatedAt' => CarbonImmutable::parse($row->updated_at)->toIso8601String(),
            ], $rows));
        } catch (\Throwable) {
            return response()->json(['error' => 'Error al consultar celdas en PostgreSQL'], 500);
        }
    }

    /**
     * GET /api/cells/{id}/bitacora — historial de cambios de la celda
     * (acciones registradas en infraestructura_bitacora por el módulo).
     */
    #[OA\Get(path: '/api/cells/{id}/bitacora', tags: ['Infraestructura'], summary: 'Historial de cambios de la celda RFP (SUPERADMIN/ADMIN)')]
    #[OA\Parameter(name: 'id', in: 'path', required: true, schema: new OA\Schema(type: 'integer'))]
    #[OA\Response(response: 200, description: 'Historial ordenado por fecha descendente')]
    public function bitacora(int $id): JsonResponse
    {
        try {
            $rows = DB::select('
                SELECT b.id, b.accion, b.payload, b.created_at,
                       o.email AS operador_email, o.nombre AS operador_nombre
                FROM infraestructura_bitacora b
                LEFT JOIN operadores o ON o.id = b.operador_id
                WHERE b.tabla = ? AND b.registro_id = ?
                ORDER BY b.created_at DESC, b.id DESC
                LIMIT 50
            ', ['celdas', $id]);

            return response()->json(array_map(function (object $row): array {
                $payload = $row->payload;
                if (is_string($payload)) {
                    $payload = json_decode($payload, true);
                }

                $operadorNombre = $row->operador_nombre ?? null;
                $operadorEmail = $row->operador_email ?? null;

                return [
                    'id' => (int) $row->id,
                    'accion' => $row->accion,
                    'operador' => $operadorNombre ?? $operadorEmail ?? null,
                    'operadorNombre' => $operadorNombre,
                    'operadorEmail' => $operadorEmail,
                    'payload' => $payload ?? null,
                    'createdAt' => CarbonImmutable::parse($row->created_at)->toIso8601String(),
                ];
            }, $rows));
        } catch (\Throwable) {
            return response()->json(['error' => 'Error al consultar la bitácora de la celda'], 500);
        }
    }

    /**
     * Valida los parámetros comunes del lote y prepara el generador.
     *
     * @return array<string, mixed>
     */
    private function validarParametrosLote(Request $request): array
    {
        $validado = $request->validate([
            'cantidad' => ['required', 'integer', 'min:1', 'max:100'],
            'municipio' => ['required', Rule::in(['EL ALTO', 'LA PAZ'])],
            'zona_id' => ['required', 'integer', Rule::exists('zonas', 'id')],
            'prefijo_codigo' => ['required', 'string', 'max:30', 'regex:/^RFP-(ELA|LP)$/'],
            'direccion_base' => ['nullable', 'string', 'max:255'],
            'centro' => ['required', 'array'],
            'centro.latitud' => ['required', 'numeric', 'between:-17.2,-16.2'],
            'centro.longitud' => ['required', 'numeric', 'between:-69.0,-67.9'],
            'radio_km' => ['required', 'numeric', 'min:0.1', 'max:20'],
            'capacidad_abonados_prevista' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'estado' => ['nullable', Rule::in(CellStateMachine::ESTADOS)],
            'estado_energia' => ['nullable', Rule::in(CellStateMachine::ESTADOS_ENERGIA)],
        ]);

        $zona = Zone::query()->findOrFail((int) $validado['zona_id']);

        return [
            'id_inicial' => (int) DB::table('celdas')->max('id') + 1,
            'cantidad' => (int) $validado['cantidad'],
            'municipio' => (string) $validado['municipio'],
            'zona_id' => (int) $validado['zona_id'],
            'zona_nombre' => (string) $zona->nombre,
            'prefijo_codigo' => strtoupper((string) $validado['prefijo_codigo']),
            'direccion_base' => $validado['direccion_base'] ?? null,
            'latitud' => (float) $validado['centro']['latitud'],
            'longitud' => (float) $validado['centro']['longitud'],
            'radio_km' => (float) $validado['radio_km'],
            'capacidad_abonados_prevista' => $validado['capacidad_abonados_prevista'] !== null
                ? (int) $validado['capacidad_abonados_prevista']
                : null,
            'estado' => (string) ($validado['estado'] ?? 'PLANEADA'),
            'estado_energia' => (string) ($validado['estado_energia']
                ?? (($validado['estado'] ?? 'PLANEADA') === CellStateMachine::EN_SERVICIO
                    ? CellStateMachine::ENCENDIDA
                    : CellStateMachine::APAGADA)),
        ];
    }

    /**
     * POST /api/cells/lote/preview — filas sugeridas sin persistir.
     */
    public function lotePreview(Request $request): JsonResponse
    {
        $parametros = $this->validarParametrosLote($request);
        $filas = CellBatchGenerator::generar($parametros);

        return response()->json([
            'idInicial' => $parametros['id_inicial'],
            'total' => count($filas),
            'filas' => $filas,
        ]);
    }

    /**
     * POST /api/cells/lote — crea todas las celdas en una transacción.
     */
    public function loteStore(Request $request): JsonResponse
    {
        $parametros = $this->validarParametrosLote($request);
        $editadas = $request->validate([
            'filas' => ['nullable', 'array', 'min:1', 'max:100'],
            'filas.*.id' => ['required_with:filas', 'integer'],
            'filas.*.codigo' => ['required_with:filas', 'string', 'max:50', 'regex:/^RFP-(ELA|LP)-[0-9]{3}$/'],
            'filas.*.nombre' => ['required_with:filas', 'string', 'max:255'],
            'filas.*.direccion' => ['nullable', 'string', 'max:255'],
            'filas.*.latitud' => ['required_with:filas', 'numeric', 'min:-90', 'max:90'],
            'filas.*.longitud' => ['required_with:filas', 'numeric', 'min:-180', 'max:180'],
        ])['filas'] ?? null;

        if ($editadas !== null) {
            $filas = array_map(fn (array $fila): array => [
                'id' => (int) $fila['id'],
                'codigo' => $fila['codigo'],
                'nombre' => $fila['nombre'],
                'departamento' => 'LA PAZ',
                'municipio' => $parametros['municipio'],
                'zona_id' => $parametros['zona_id'],
                'zona' => $parametros['zona_nombre'],
                'direccion' => $fila['direccion'] ?? null,
                'latitud' => (float) $fila['latitud'],
                'longitud' => (float) $fila['longitud'],
                'radio_cobertura_km' => $parametros['radio_km'],
                'capacidad_abonados_prevista' => $parametros['capacidad_abonados_prevista'],
                'estado' => $parametros['estado'],
                'estado_energia' => $parametros['estado_energia'],
                'activo' => true,
            ], $editadas);
        } else {
            $filas = CellBatchGenerator::generar($parametros);
        }

        foreach ($filas as $fila) {
            $estadoFila = (string) ($fila['estado'] ?? $parametros['estado']);
            $energiaFila = (string) ($fila['estado_energia'] ?? $parametros['estado_energia']);
            if (! CellStateMachine::energiaValida($estadoFila, $energiaFila)) {
                return response()->json([
                    'message' => "Estado eléctrico {$energiaFila} no válido para {$estadoFila}.",
                    'estados_energia' => CellStateMachine::ESTADOS_ENERGIA,
                ], 422);
            }
        }

        $operador = OperatorToken::resolve($request);

        $ids = array_column($filas, 'id');
        $codigos = array_column($filas, 'codigo');
        $existentes = DB::table('celdas')
            ->whereIn('id', $ids)
            ->orWhereIn('codigo', $codigos)
            ->count();
        if ($existentes > 0) {
            return response()->json([
                'message' => 'Algunos IDs o códigos del lote ya existen. Vuelve a generar la previsualización.',
            ], 422);
        }

        $creadas = DB::transaction(function () use ($filas, $operador): array {
            $resultado = [];
            foreach ($filas as $fila) {
                $celda = Cell::query()->create($fila);
                CeldaBitacora::crear($celda, $operador?->id);
                $resultado[] = [
                    'id' => $celda->id,
                    'codigo' => $celda->codigo,
                    'nombre' => $celda->nombre,
                    'municipio' => $celda->municipio,
                    'latitud' => $celda->latitud,
                    'longitud' => $celda->longitud,
                ];
            }

            return $resultado;
        });

        return response()->json([
            'message' => count($creadas).' celdas creadas exitosamente.',
            'celdas' => $creadas,
        ], 201);
    }

    /**
     * POST /api/cells — crear celda (RFP). El id es el número de RFP (no auto).
     */
    #[OA\Post(path: '/api/cells', tags: ['Infraestructura'], summary: 'Crear celda RFP (SUPERADMIN/ADMIN)')]
    #[OA\RequestBody(required: true, content: new OA\JsonContent(required: ['id', 'nombre'], properties: [
        new OA\Property(property: 'id', type: 'integer', description: 'Número de RFP (clave)'),
        new OA\Property(property: 'nombre', type: 'string'),
        new OA\Property(property: 'tecnologia', type: 'string', nullable: true),
        new OA\Property(property: 'descripcion', type: 'string', nullable: true),
        new OA\Property(property: 'rfp_modelo', type: 'string', nullable: true),
        new OA\Property(property: 'banda_frecuencia', type: 'string', nullable: true),
        new OA\Property(property: 'capacidad_canales', type: 'integer', nullable: true),
        new OA\Property(property: 'radio_cobertura_km', type: 'number', nullable: true),
        new OA\Property(property: 'latitud', type: 'number', nullable: true),
        new OA\Property(property: 'longitud', type: 'number', nullable: true),
    ]))]
    #[OA\Response(response: 201, description: 'Celda creada')]
    #[OA\Response(response: 422, description: 'Validación fallida')]
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['required', 'integer', Rule::unique('celdas', 'id')],
            'numero_celda' => ['nullable', 'integer', 'min:1', function (string $atributo, mixed $valor, callable $fallar) use ($request): void {
                if ($valor === null) {
                    return;
                }
                $existe = DB::table('celdas')
                    ->where('numero_celda', $valor)
                    ->where('municipio', $request->input('municipio'))
                    ->exists();
                if ($existe) {
                    $fallar('El número de celda ya está usado en este municipio.');
                }
            }],
            'codigo' => ['nullable', 'string', 'max:50', 'regex:/^RFP-(ELA|LP)-[0-9]{3}$/', Rule::unique('celdas', 'codigo')],
            'nombre' => ['required', 'string', 'max:255'],
            'tecnologia' => ['nullable', 'string', 'max:100', Rule::in(CellCatalog::TECNOLOGIAS)],
            'descripcion' => ['nullable', 'string'],
            'rfp_modelo' => ['nullable', 'string', 'max:255', Rule::in(CellCatalog::MODELOS_RFP)],
            'banda_frecuencia' => ['nullable', 'string', 'max:100', Rule::in(CellCatalog::BANDAS_FRECUENCIA)],
            'capacidad_canales' => ['nullable', 'integer', 'min:0'],
            'capacidad_abonados_prevista' => ['nullable', 'integer', 'min:0'],
            'radio_cobertura_km' => ['nullable', 'numeric', 'min:0'],
            'latitud' => ['nullable', 'numeric', 'min:-90', 'max:90'],
            'longitud' => ['nullable', 'numeric', 'min:-180', 'max:180'],
            'departamento' => ['nullable', 'string', 'max:40', Rule::in(CellCatalog::DEPARTAMENTOS)],
            'municipio' => ['nullable', Rule::in(['EL ALTO', 'LA PAZ'])],
            'zona_id' => ['nullable', 'integer', Rule::exists('zonas', 'id')],
            'direccion' => ['nullable', 'string', 'max:255'],
            'rangos_numeracion' => ['sometimes', 'array', function (string $atributo, mixed $valor, callable $fallar): void {
                if (! CellNumberingRanges::sonValidos($valor)) {
                    $fallar('Cada rango debe tener desde y hasta enteros con desde <= hasta.');
                }
                if (CellNumberingRanges::solapanConOtras(CellNumberingRanges::normalizar($valor))) {
                    $fallar('Uno o más rangos ya están asignados a otra celda.');
                }
            }],
            'estado' => ['nullable', Rule::in(CellStateMachine::ESTADOS)],
            'estado_energia' => ['nullable', Rule::in(CellStateMachine::ESTADOS_ENERGIA)],
            'activo' => ['nullable', 'boolean'],
            // Campos del formulario de edición / ficha técnica: persistir en `fill($validated)`.
            'codigo_dpi' => ['nullable', 'string', 'max:100'],
            'numero_medidor' => ['nullable', 'string', 'max:100'],
            'resistencia_tierra_ohm' => ['nullable', 'numeric', 'min:0'],
            'corriente_flotante_a' => ['nullable', 'numeric', 'min:0'],
            'corriente_carga_a' => ['nullable', 'numeric', 'min:0'],
            'observaciones' => ['nullable', 'string'],
            'motivo_estado' => ['nullable', 'string', 'max:255'],
        ]);

        $prefijo = ($validated['municipio'] ?? null) === 'LA PAZ' ? 'LP' : 'ELA';
        $numero = (int) ($validated['numero_celda'] ?? $validated['id']);

        $estado = $validated['estado'] ?? 'PLANEADA';
        $energia = $validated['estado_energia']
            ?? ($estado === CellStateMachine::EN_SERVICIO ? CellStateMachine::ENCENDIDA : CellStateMachine::APAGADA);
        if (! CellStateMachine::energiaValida($estado, $energia)) {
            return response()->json([
                'message' => "Estado eléctrico {$energia} no válido para {$estado}.",
                'estados_energia' => CellStateMachine::ESTADOS_ENERGIA,
            ], 422);
        }

        $operador = OperatorToken::resolve($request);

        $cell = Cell::create([
            'id' => $validated['id'],
            'codigo' => $validated['codigo'] ?? sprintf('RFP-%s-%03d', $prefijo, $numero % 1000),
            'numero_celda' => $validated['numero_celda'] ?? null,
            'fecha_estado' => ($validated['estado'] ?? null) !== null ? now() : null,
            'nombre' => $validated['nombre'],
            'tecnologia' => $validated['tecnologia'] ?? 'DECT-Link',
            'descripcion' => $validated['descripcion'] ?? null,
            'rfp_modelo' => $validated['rfp_modelo'] ?? null,
            'banda_frecuencia' => $validated['banda_frecuencia'] ?? '1880 - 1900 MHz (DECT GAP)',
            'capacidad_canales' => $validated['capacidad_canales'] ?? null,
            'capacidad_abonados_prevista' => $validated['capacidad_abonados_prevista'] ?? null,
            'radio_cobertura_km' => $validated['radio_cobertura_km'] ?? null,
            'latitud' => $validated['latitud'] ?? null,
            'longitud' => $validated['longitud'] ?? null,
            'departamento' => $validated['departamento'] ?? 'LA PAZ',
            'municipio' => $validated['municipio'] ?? null,
            'zona_id' => $validated['zona_id'] ?? null,
            'direccion' => $validated['direccion'] ?? null,
            'rangos_numeracion' => CellNumberingRanges::normalizar($validated['rangos_numeracion'] ?? []),
            'estado' => $estado,
            'estado_energia' => $energia,
            'activo' => $validated['activo'] ?? true,
            'motivo_estado' => $validated['motivo_estado'] ?? null,
            'codigo_dpi' => $validated['codigo_dpi'] ?? null,
            'numero_medidor' => $validated['numero_medidor'] ?? null,
            'resistencia_tierra_ohm' => $validated['resistencia_tierra_ohm'] ?? null,
            'corriente_flotante_a' => $validated['corriente_flotante_a'] ?? null,
            'corriente_carga_a' => $validated['corriente_carga_a'] ?? null,
            'observaciones' => $validated['observaciones'] ?? null,
        ]);

        CeldaBitacora::crear($cell, $operador?->id);

        return response()->json([
            'message' => 'Celda creada exitosamente.',
            'celda' => [
                'id' => $cell->id,
                'codigo' => $cell->codigo,
                'nombre' => $cell->nombre,
                'tecnologia' => $cell->tecnologia,
                'descripcion' => $cell->descripcion,
                'rfpModelo' => $cell->rfp_modelo,
                'bandaFrecuencia' => $cell->banda_frecuencia,
                'capacidadCanales' => $cell->capacidad_canales,
                'radioCoberturaKm' => $cell->radio_cobertura_km,
                'latitud' => $cell->latitud,
                'longitud' => $cell->longitud,
                'updatedAt' => $cell->updated_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * PATCH /api/cells/{id} — actualizar celda existente.
     */
    #[OA\Patch(path: '/api/cells/{id}', tags: ['Infraestructura'], summary: 'Editar celda RFP (SUPERADMIN/ADMIN)')]
    #[OA\Parameter(name: 'id', in: 'path', required: true, schema: new OA\Schema(type: 'integer'))]
    #[OA\RequestBody(required: true, content: new OA\JsonContent(properties: [
        new OA\Property(property: 'nombre', type: 'string'),
        new OA\Property(property: 'tecnologia', type: 'string', nullable: true),
        new OA\Property(property: 'descripcion', type: 'string', nullable: true),
        new OA\Property(property: 'rfp_modelo', type: 'string', nullable: true),
        new OA\Property(property: 'banda_frecuencia', type: 'string', nullable: true),
        new OA\Property(property: 'capacidad_canales', type: 'integer', nullable: true),
        new OA\Property(property: 'radio_cobertura_km', type: 'number', nullable: true),
        new OA\Property(property: 'latitud', type: 'number', nullable: true),
        new OA\Property(property: 'longitud', type: 'number', nullable: true),
    ]))]
    #[OA\Response(response: 200, description: 'Celda actualizada')]
    public function update(Request $request, int $id): JsonResponse
    {
        $cell = Cell::query()->findOrFail($id);

        $validated = $request->validate([
            'numero_celda' => ['nullable', 'integer', 'min:1', function (string $atributo, mixed $valor, callable $fallar) use ($request, $id, $cell): void {
                if ($valor === null) {
                    return;
                }
                $municipio = $request->input('municipio', $cell->municipio);
                $existe = DB::table('celdas')
                    ->where('numero_celda', $valor)
                    ->where('municipio', $municipio)
                    ->where('id', '!=', $id)
                    ->exists();
                if ($existe) {
                    $fallar('El número de celda ya está usado en este municipio.');
                }
            }],
            'codigo' => ['sometimes', 'string', 'max:50', 'regex:/^RFP-(ELA|LP)-[0-9]{3}$/', Rule::unique('celdas', 'codigo')->ignore($id)],
            'nombre' => ['sometimes', 'string', 'max:255'],
            'tecnologia' => ['nullable', 'string', 'max:100', Rule::in(CellCatalog::TECNOLOGIAS)],
            'descripcion' => ['nullable', 'string'],
            'rfp_modelo' => ['nullable', 'string', 'max:255', Rule::in(CellCatalog::MODELOS_RFP)],
            'banda_frecuencia' => ['nullable', 'string', 'max:100', Rule::in(CellCatalog::BANDAS_FRECUENCIA)],
            'capacidad_canales' => ['nullable', 'integer', 'min:0'],
            'capacidad_abonados_prevista' => ['nullable', 'integer', 'min:0'],
            'radio_cobertura_km' => ['nullable', 'numeric', 'min:0'],
            'latitud' => ['nullable', 'numeric', 'min:-90', 'max:90'],
            'longitud' => ['nullable', 'numeric', 'min:-180', 'max:180'],
            'departamento' => ['nullable', 'string', 'max:40', Rule::in(CellCatalog::DEPARTAMENTOS)],
            'municipio' => ['nullable', Rule::in(['EL ALTO', 'LA PAZ'])],
            'zona_id' => ['nullable', 'integer', Rule::exists('zonas', 'id')],
            'direccion' => ['nullable', 'string', 'max:255'],
            'rangos_numeracion' => ['sometimes', 'array', function (string $atributo, mixed $valor, callable $fallar) use ($id): void {
                if (! CellNumberingRanges::sonValidos($valor)) {
                    $fallar('Cada rango debe tener desde y hasta enteros con desde <= hasta.');
                }
                if (CellNumberingRanges::solapanConOtras(CellNumberingRanges::normalizar($valor), $id)) {
                    $fallar('Uno o más rangos ya están asignados a otra celda.');
                }
            }],
            'estado' => ['sometimes', Rule::in(CellStateMachine::ESTADOS), function (string $atributo, mixed $valor, callable $fallar) use ($cell): void {
                if ($valor !== null && $valor !== $cell->estado && ! CellStateMachine::puede($cell->estado, (string) $valor)) {
                    $fallar('Transición de estado no permitida.');
                }
            }],
            // Estado eléctrico (antes no se validaba ni se persistía en edición).
            'estado_energia' => ['sometimes', Rule::in(CellStateMachine::ESTADOS_ENERGIA)],
            'activo' => ['nullable', 'boolean'],
            // Campos del formulario de edición / ficha técnica: persistir en `fill($validated)`.
            'codigo_dpi' => ['nullable', 'string', 'max:100'],
            'numero_medidor' => ['nullable', 'string', 'max:100'],
            'resistencia_tierra_ohm' => ['nullable', 'numeric', 'min:0'],
            'corriente_flotante_a' => ['nullable', 'numeric', 'min:0'],
            'corriente_carga_a' => ['nullable', 'numeric', 'min:0'],
            'observaciones' => ['nullable', 'string'],
            'motivo_estado' => ['nullable', 'string', 'max:255'],
        ]);

        if (isset($validated['rangos_numeracion'])) {
            $validated['rangos_numeracion'] = CellNumberingRanges::normalizar($validated['rangos_numeracion']);
        }

        $operador = OperatorToken::resolve($request);

        $antes = $cell->toArray();
        $estadoAnterior = $cell->estado;
        $estadoFinal = (string) ($validated['estado'] ?? $cell->estado);

        // `PATCH /cells/{id}` conserva el contrato existente; la transición estricta
        // estado/energía se aplica en `cambiarEstado`. Aquí no perdemos `estado_energia`.
        if (
            $estadoFinal !== $estadoAnterior
            && CellStateMachine::requiereJefatura($estadoAnterior, $estadoFinal)
            && $operador?->rolCanonico() !== 'SUPERADMIN'
        ) {
            return response()->json([
                'message' => 'La reactivación de una celda de baja/retiro requiere SUPERADMIN.',
            ], 403);
        }

        $cell->fill($validated);
        if (isset($validated['estado']) && $validated['estado'] !== $estadoAnterior) {
            $cell->fecha_estado = now();
        }
        $cell->save();

        CeldaBitacora::modificar($cell, $antes, $operador?->id);

        return response()->json([
            'message' => 'Celda actualizada exitosamente.',
            'celda' => [
                'id' => $cell->id,
                'codigo' => $cell->codigo,
                'nombre' => $cell->nombre,
                'tecnologia' => $cell->tecnologia,
                'descripcion' => $cell->descripcion,
                'rfpModelo' => $cell->rfp_modelo,
                'bandaFrecuencia' => $cell->banda_frecuencia,
                'capacidadCanales' => $cell->capacidad_canales,
                'radioCoberturaKm' => $cell->radio_cobertura_km,
                'latitud' => $cell->latitud,
                'longitud' => $cell->longitud,
                'updatedAt' => $cell->updated_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * DELETE /api/cells/{id} — borrado físico (solo SUPERADMIN).
     * Falla si la celda tiene abonados asignados (FK RESTRICT).
     */
    #[OA\Delete(path: '/api/cells/{id}', tags: ['Infraestructura'], summary: 'Eliminar celda RFP (solo SUPERADMIN)')]
    #[OA\Parameter(name: 'id', in: 'path', required: true, schema: new OA\Schema(type: 'integer'))]
    #[OA\Response(response: 200, description: 'Celda eliminada')]
    #[OA\Response(response: 403, description: 'Rol sin permiso')]
    #[OA\Response(response: 409, description: 'Celda con abonados asignados')]
    public function destroy(Request $request, int $id): JsonResponse
    {
        $cell = Cell::query()->findOrFail($id);

        if ($cell->lineas()->exists()) {
            return response()->json([
                'message' => 'No se puede eliminar la celda porque tiene abonados asignados. Reasigna o elimina primero los abonados.',
            ], 409);
        }

        $antes = $cell->toArray();
        $operador = OperatorToken::resolve($request);

        $cell->delete();

        CeldaBitacora::eliminar($id, $antes, $operador?->id);

        return response()->json(['message' => 'Celda eliminada exitosamente.']);
    }
}
