<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cell;
use App\Models\ContratoServidumbre;
use App\Models\PagoServidumbre;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServidumbresController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ContratoServidumbre::query()
            ->with(['celda:id,codigo,nombre', 'propietarios'])
            ->withCount([
                'pagos as pagos_pendientes_count' => fn ($q) => $q->where('estado', 'PENDIENTE'),
                'pagos as pagos_atrasados_count' => fn ($q) => $q->where('estado', 'ATRASADO'),
            ])
            ->orderByRaw("CASE WHEN estado = 'VIGENTE' THEN 0 WHEN estado = 'POR_VENCER' THEN 1 WHEN estado = 'BORRADOR' THEN 2 WHEN estado = 'VENCIDO' THEN 3 ELSE 4 END")
            ->orderBy('fecha_fin');

        if ($request->filled('id_celda')) {
            $query->where('id_celda', (int) $request->integer('id_celda'));
        }
        if ($request->filled('estado')) {
            $query->where('estado', (string) $request->string('estado'));
        }
        if ($request->boolean('por_vencer')) {
            $query->whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(90)->endOfDay()]);
        }
        if ($request->filled('q')) {
            $q = mb_strtolower(trim((string) $request->string('q')));
            $query->where(function ($sub) use ($q) {
                $like = "%{$q}%";
                $sub->whereRaw('LOWER(propietario_nombre) LIKE ?', [$like])
                    ->orWhereRaw("LOWER(COALESCE(propietario_documento, '')) LIKE ?", [$like])
                    ->orWhereRaw("LOWER(COALESCE(direccion_predio, '')) LIKE ?", [$like]);
            });
        }

        $items = $query->limit(500)->get()->map(fn (ContratoServidumbre $c) => $this->serialize($c));

        $resumen = [
            'vigentes' => ContratoServidumbre::where('estado', 'VIGENTE')->count(),
            'por_vencer_30' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(30)->endOfDay()])->count(),
            'por_vencer_60' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(60)->endOfDay()])->count(),
            'por_vencer_90' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(90)->endOfDay()])->count(),
            'pagos_pendientes' => PagoServidumbre::where('estado', 'PENDIENTE')->count(),
            'pagos_atrasados' => PagoServidumbre::where('estado', 'ATRASADO')->count(),
        ];

        return response()->json(['contratos' => $items, 'resumen' => $resumen]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $propietarios = $this->validatedPropietarios($request);
        $this->assertCeldaExists($data['id_celda']);
        $contrato = ContratoServidumbre::create($data);
        $this->syncPropietarios($contrato, $propietarios);
        $contrato->load(['celda:id,codigo,nombre', 'propietarios']);

        return response()->json(['message' => 'Contrato de servidumbre creado.', 'contrato' => $this->serialize($contrato)], 201);
    }

    public function update(Request $request, ContratoServidumbre $contrato): JsonResponse
    {
        $data = $this->validated($request, $contrato->id);
        $propietarios = $this->validatedPropietarios($request);
        $this->assertCeldaExists($data['id_celda']);
        $contrato->update($data);
        $this->syncPropietarios($contrato, $propietarios);
        $contrato->load(['celda:id,codigo,nombre', 'propietarios']);

        return response()->json(['message' => 'Contrato de servidumbre actualizado.', 'contrato' => $this->serialize($contrato)]);
    }

    public function pagos(ContratoServidumbre $contrato): JsonResponse
    {
        $pagos = $contrato->pagos()->orderByDesc('fecha_programada')->orderByDesc('id')->limit(200)->get()->map(fn (PagoServidumbre $p) => $this->serializePago($p));

        return response()->json(['pagos' => $pagos]);
    }

    public function storePago(Request $request, ContratoServidumbre $contrato): JsonResponse
    {
        $data = $this->validatePago($request);
        $pago = $contrato->pagos()->create($data);
        if ($data['estado'] === 'PAGADO') {
            $contrato->update(['ultimo_pago' => $data['fecha_pago'] ?? $data['fecha_programada'] ?? now()->toDateString()]);
        }

        return response()->json(['message' => 'Pago registrado.', 'pago' => $this->serializePago($pago)], 201);
    }

    public function updatePago(Request $request, ContratoServidumbre $contrato, PagoServidumbre $pago): JsonResponse
    {
        abort_unless($pago->contrato_servidumbre_id === $contrato->id, 404);
        $data = $this->validatePago($request);
        $pago->update($data);
        if ($data['estado'] === 'PAGADO') {
            $contrato->update(['ultimo_pago' => $data['fecha_pago'] ?? $data['fecha_programada'] ?? $contrato->ultimo_pago]);
        }

        return response()->json(['message' => 'Pago actualizado.', 'pago' => $this->serializePago($pago)]);
    }

    public function resumen(): JsonResponse
    {
        $resumen = [
            'vigentes' => ContratoServidumbre::where('estado', 'VIGENTE')->count(),
            'por_vencer_30' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(30)->endOfDay()])->count(),
            'por_vencer_60' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(60)->endOfDay()])->count(),
            'por_vencer_90' => ContratoServidumbre::whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(90)->endOfDay()])->count(),
            'pagos_pendientes' => PagoServidumbre::where('estado', 'PENDIENTE')->count(),
            'pagos_atrasados' => PagoServidumbre::where('estado', 'ATRASADO')->count(),
            'monto_mensual_vigente_bob' => (float) ContratoServidumbre::where('estado', 'VIGENTE')->where('modalidad_pago', 'MENSUAL')->selectRaw("COALESCE(SUM(COALESCE(monto_bob_referencial, monto)),0) as total")->value('total'),
        ];
        $proximos = ContratoServidumbre::query()->with('celda:id,codigo,nombre')
            ->whereNotNull('fecha_fin')->whereBetween('fecha_fin', [now()->startOfDay(), now()->addDays(90)->endOfDay()])
            ->orderBy('fecha_fin')->limit(10)->get()->map(fn ($c) => $this->serialize($c));

        return response()->json(['resumen' => $resumen, 'por_vencer' => $proximos]);
    }

    public function generarCronograma(ContratoServidumbre $contrato): JsonResponse
    {
        $inicio = $contrato->fecha_inicio ?? now();
        $fin = $contrato->fecha_fin;
        if (! $fin) {
            $meses = $contrato->vigencia_meses ?: 12;
            $fin = $inicio->copy()->addMonths($meses);
        }
        $stepMonths = match ($contrato->modalidad_pago) {
            'MENSUAL' => 1,
            'TRIMESTRAL' => 3,
            'SEMESTRAL' => 6,
            'ANUAL' => 12,
            'GLOBAL' => null,
            default => 1,
        };
        $created = 0;
        $cursor = $inicio->copy();
        $periodos = [];
        if ($stepMonths === null) {
            $periodos[] = $cursor->copy();
        } else {
            while ($cursor <= $fin && count($periodos) < 240) {
                $periodos[] = $cursor->copy();
                $cursor = $cursor->copy()->addMonths($stepMonths);
            }
        }
        foreach ($periodos as $fecha) {
            $periodo = $stepMonths === null ? 'GLOBAL' : $fecha->format('Y-m');
            $exists = $contrato->pagos()->where('periodo', $periodo)->exists();
            if ($exists) {
                continue;
            }
            $tc = $contrato->moneda === 'USD' ? ((float) ($contrato->tipo_cambio_referencial ?? TipoCambio::vigenteUsdBob()?->tasa ?? 0)) : null;
            $montoBob = $contrato->moneda === 'USD'
                ? (($tc && $contrato->monto !== null) ? round(((float) $contrato->monto) * $tc, 2) : null)
                : ($contrato->monto !== null ? round((float) $contrato->monto, 2) : null);
            $contrato->pagos()->create([
                'periodo' => $periodo,
                'fecha_programada' => $fecha->toDateString(),
                'monto' => $contrato->monto,
                'moneda' => $contrato->moneda ?? 'BOB',
                'tipo_cambio' => $tc ?: null,
                'monto_bob' => $montoBob,
                'estado' => $fecha->isPast() ? 'ATRASADO' : 'PENDIENTE',
            ]);
            $created++;
        }

        return response()->json(['message' => "Cronograma generado ($created pagos nuevos).", 'created' => $created]);
    }

    public function aplicarReajuste(ContratoServidumbre $contrato): JsonResponse
    {
        $tipo = $contrato->tipo_reajuste ?? 'NINGUNO';
        $valor = (float) ($contrato->reajuste_valor ?? 0);
        $monto = (float) ($contrato->monto ?? 0);
        if ($tipo === 'NINGUNO' || $valor <= 0 || $monto <= 0) {
            return response()->json(['message' => 'No hay reajuste aplicable (define tipo y valor).'], 422);
        }
        $factor = 1 + ($valor / 100);
        $nuevo = round($monto * $factor, 2);
        $contrato->update(['monto' => $nuevo, 'ultimo_reajuste_at' => now()->toDateString()]);

        return response()->json(['message' => "Reajuste aplicado. Nuevo monto: {$nuevo} {$contrato->moneda}", 'monto' => $nuevo, 'contrato' => $this->serialize($contrato->fresh(['celda']))]);
    }

    public function uploadArchivo(Request $request, ContratoServidumbre $contrato): JsonResponse
    {
        $request->validate([
            'archivo' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ]);
        $file = $request->file('archivo');
        if ($contrato->archivo_path) {
            Storage::disk('local')->delete($contrato->archivo_path);
        }
        $path = $file->store('servidumbres', 'local');
        $contrato->update([
            'archivo_path' => $path,
            'archivo_nombre' => $file->getClientOriginalName(),
        ]);

        return response()->json(['message' => 'Archivo adjuntado.', 'contrato' => $this->serialize($contrato->fresh(['celda']))]);
    }

    public function downloadArchivo(ContratoServidumbre $contrato): StreamedResponse
    {
        abort_unless($contrato->archivo_path && Storage::disk('local')->exists($contrato->archivo_path), 404, 'El contrato no tiene archivo adjunto.');

        return Storage::disk('local')->download($contrato->archivo_path, $contrato->archivo_nombre ?: 'contrato-servidumbre');
    }

    public function tipoCambioVigente(): JsonResponse
    {
        $tc = TipoCambio::vigenteUsdBob();
        return response()->json(['tipo_cambio' => $tc ? $this->serializeTipoCambio($tc) : null]);
    }

    public function storeTipoCambio(Request $request): JsonResponse
    {
        $data = $request->validate([
            'fecha' => ['required', 'date'],
            'tasa' => ['required', 'numeric', 'min:0.000001'],
            'tasa_compra' => ['nullable', 'numeric', 'min:0.000001'],
            'tasa_venta' => ['nullable', 'numeric', 'min:0.000001'],
            'fuente' => ['nullable', 'string', 'max:60'],
        ]);
        $tc = TipoCambio::updateOrCreate(
            ['fecha' => $data['fecha'], 'moneda_origen' => 'USD', 'moneda_destino' => 'BOB'],
            [
                'tasa' => $data['tasa'],
                'tasa_compra' => $data['tasa_compra'] ?? null,
                'tasa_venta' => $data['tasa_venta'] ?? $data['tasa'],
                'fuente' => $data['fuente'] ?? 'MANUAL',
                'activo' => true,
            ]
        );
        return response()->json(['message' => 'Tipo de cambio guardado.', 'tipo_cambio' => $this->serializeTipoCambio($tc)], 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?int $id = null): array
    {
        $data = $request->validate([
            'id_celda' => ['required', 'integer', 'exists:celdas,id'],
            'propietario_nombre' => ['required', 'string', 'max:160'],
            'propietario_documento' => ['nullable', 'string', 'max:40'],
            'propietario_contacto' => ['nullable', 'string', 'max:120'],
            'cuenta_bancaria' => ['nullable', 'string', 'max:120'],
            'banco' => ['nullable', 'string', 'max:120'],
            'direccion_predio' => ['nullable', 'string', 'max:255'],
            'estado' => ['required', 'string', Rule::in(ContratoServidumbre::ESTADOS)],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'vigencia_meses' => ['nullable', 'integer', 'min:1', 'max:600'],
            'monto' => ['nullable', 'numeric', 'min:0'],
            'garantia_monto' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['nullable', 'string', 'max:10'],
            'tipo_cambio_referencial' => ['nullable', 'numeric', 'min:0'],
            'modalidad_pago' => ['required', 'string', Rule::in(ContratoServidumbre::MODALIDADES)],
            'forma_pago' => ['nullable', 'string', Rule::in(['EFECTIVO', 'DEPOSITO_BANCARIO', 'CHEQUE', 'TRANSFERENCIA', 'OTRO'])],
            'forma_pago_detalle' => ['nullable', 'string', 'max:255'],
            'tipo_reajuste' => ['nullable', 'string', Rule::in(['NINGUNO', 'FIJO', 'IPC'])],
            'reajuste_valor' => ['nullable', 'numeric', 'min:0'],
            'reajuste_cada_meses' => ['nullable', 'integer', 'min:1', 'max:120'],
            'dia_pago' => ['nullable', 'integer', 'min:1', 'max:31'],
            'proximo_pago' => ['nullable', 'date'],
            'ultimo_pago' => ['nullable', 'date'],
            'observaciones' => ['nullable', 'string', 'max:2000'],
            'documento_ref' => ['nullable', 'string', 'max:255'],
        ]);

        $data['moneda'] = strtoupper((string) ($data['moneda'] ?? 'BOB'));
        $data = $this->applyTipoCambioContrato($data);

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePago(Request $request): array
    {
        $data = $request->validate([
            'periodo' => ['nullable', 'string', 'max:30'],
            'fecha_programada' => ['nullable', 'date'],
            'fecha_pago' => ['nullable', 'date'],
            'monto' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['nullable', 'string', 'max:10'],
            'tipo_cambio' => ['nullable', 'numeric', 'min:0'],
            'estado' => ['required', 'string', Rule::in(PagoServidumbre::ESTADOS)],
            'metodo_pago' => ['nullable', 'string', Rule::in(['EFECTIVO', 'DEPOSITO_BANCARIO', 'CHEQUE', 'TRANSFERENCIA', 'OTRO'])],
            'referencia_pago' => ['nullable', 'string', 'max:120'],
            'banco_pago' => ['nullable', 'string', 'max:120'],
            'beneficiario_nombre' => ['nullable', 'string', 'max:160'],
            'beneficiario_documento' => ['nullable', 'string', 'max:40'],
            'pago_con_poder' => ['nullable', 'boolean'],
            'poder_representante_nombre' => ['nullable', 'string', 'max:160'],
            'poder_representante_documento' => ['nullable', 'string', 'max:40'],
            'poder_referencia' => ['nullable', 'string', 'max:120'],
            'comprobante' => ['nullable', 'string', 'max:120'],
            'observaciones' => ['nullable', 'string', 'max:2000'],
        ]);
        $data['pago_con_poder'] = (bool) ($data['pago_con_poder'] ?? false);
        $data['moneda'] = strtoupper((string) ($data['moneda'] ?? 'BOB'));
        $data = $this->applyTipoCambioPago($data);

        return $data;
    }

    /**
     * @param array<string,mixed> $data
     * @return array<string,mixed>
     */
    private function applyTipoCambioContrato(array $data): array
    {
        if (($data['moneda'] ?? 'BOB') === 'USD') {
            $tc = isset($data['tipo_cambio_referencial']) && (float) $data['tipo_cambio_referencial'] > 0
                ? (float) $data['tipo_cambio_referencial']
                : (float) (TipoCambio::vigenteUsdBob()?->tasa ?? 0);
            $data['tipo_cambio_referencial'] = $tc > 0 ? $tc : null;
            $data['monto_bob_referencial'] = ($tc > 0 && isset($data['monto']) && $data['monto'] !== null)
                ? round(((float) $data['monto']) * $tc, 2)
                : null;
        } else {
            $data['moneda'] = 'BOB';
            $data['tipo_cambio_referencial'] = null;
            $data['monto_bob_referencial'] = isset($data['monto']) && $data['monto'] !== null ? round((float) $data['monto'], 2) : null;
        }
        return $data;
    }

    /**
     * @param array<string,mixed> $data
     * @return array<string,mixed>
     */
    private function applyTipoCambioPago(array $data): array
    {
        if (($data['moneda'] ?? 'BOB') === 'USD') {
            $tc = isset($data['tipo_cambio']) && (float) $data['tipo_cambio'] > 0
                ? (float) $data['tipo_cambio']
                : (float) (TipoCambio::vigenteUsdBob()?->tasa ?? 0);
            $data['tipo_cambio'] = $tc > 0 ? $tc : null;
            $data['monto_bob'] = ($tc > 0 && isset($data['monto']) && $data['monto'] !== null)
                ? round(((float) $data['monto']) * $tc, 2)
                : null;
        } else {
            $data['moneda'] = 'BOB';
            $data['tipo_cambio'] = null;
            $data['monto_bob'] = isset($data['monto']) && $data['monto'] !== null ? round((float) $data['monto'], 2) : null;
        }
        return $data;
    }

    private function assertCeldaExists(int $id): void
    {
        Cell::query()->whereKey($id)->firstOrFail();
    }

    /**
     * @return array<int, array<string,mixed>>
     */
    private function validatedPropietarios(Request $request): array
    {
        $items = $request->validate([
            'propietarios' => ['nullable', 'array'],
            'propietarios.*.nombre' => ['required_with:propietarios', 'string', 'max:160'],
            'propietarios.*.documento' => ['nullable', 'string', 'max:40'],
            'propietarios.*.contacto' => ['nullable', 'string', 'max:120'],
            'propietarios.*.participacion_pct' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'propietarios.*.rol' => ['nullable', 'string', Rule::in(['TITULAR', 'COTITULAR', 'REPRESENTANTE', 'CONTACTO'])],
            'propietarios.*.es_principal' => ['nullable', 'boolean'],
            'propietarios.*.observaciones' => ['nullable', 'string', 'max:1000'],
        ]);
        return $items['propietarios'] ?? [];
    }

    /**
     * @param array<int, array<string,mixed>> $propietarios
     */
    private function syncPropietarios(ContratoServidumbre $contrato, array $propietarios): void
    {
        if (empty($propietarios)) {
            // compatibilidad: crear titular principal desde campos del contrato
            $contrato->propietarios()->delete();
            $contrato->propietarios()->create([
                'nombre' => $contrato->propietario_nombre,
                'documento' => $contrato->propietario_documento,
                'contacto' => $contrato->propietario_contacto,
                'rol' => 'TITULAR',
                'es_principal' => true,
            ]);
            return;
        }
        $contrato->propietarios()->delete();
        $hasPrincipal = collect($propietarios)->contains(fn ($p) => (bool) ($p['es_principal'] ?? false));
        foreach ($propietarios as $i => $p) {
            $contrato->propietarios()->create([
                'nombre' => $p['nombre'],
                'documento' => $p['documento'] ?? null,
                'contacto' => $p['contacto'] ?? null,
                'participacion_pct' => $p['participacion_pct'] ?? null,
                'rol' => $p['rol'] ?? 'TITULAR',
                'es_principal' => (bool) ($p['es_principal'] ?? false) || (! $hasPrincipal && $i === 0),
                'observaciones' => $p['observaciones'] ?? null,
            ]);
        }
        $principal = $contrato->propietarios()->where('es_principal', true)->first() ?? $contrato->propietarios()->first();
        if ($principal) {
            $contrato->update([
                'propietario_nombre' => $principal->nombre,
                'propietario_documento' => $principal->documento,
                'propietario_contacto' => $principal->contacto,
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(ContratoServidumbre $c): array
    {
        $diasParaVencer = null;
        if ($c->fecha_fin) {
            $diasParaVencer = now()->startOfDay()->diffInDays($c->fecha_fin->startOfDay(), false);
        }

        return [
            'id' => $c->id,
            'id_celda' => $c->id_celda,
            'celda_codigo' => $c->celda?->codigo,
            'celda_nombre' => $c->celda?->nombre,
            'propietario_nombre' => $c->propietario_nombre,
            'propietario_documento' => $c->propietario_documento,
            'propietario_contacto' => $c->propietario_contacto,
            'cuenta_bancaria' => $c->cuenta_bancaria,
            'banco' => $c->banco,
            'direccion_predio' => $c->direccion_predio,
            'estado' => $c->estado,
            'fecha_inicio' => $c->fecha_inicio?->toDateString(),
            'fecha_fin' => $c->fecha_fin?->toDateString(),
            'vigencia_meses' => $c->vigencia_meses,
            'monto' => $c->monto !== null ? (float) $c->monto : null,
            'garantia_monto' => $c->garantia_monto !== null ? (float) $c->garantia_monto : null,
            'moneda' => $c->moneda,
            'tipo_cambio_referencial' => $c->tipo_cambio_referencial !== null ? (float) $c->tipo_cambio_referencial : null,
            'monto_bob_referencial' => $c->monto_bob_referencial !== null ? (float) $c->monto_bob_referencial : null,
            'modalidad_pago' => $c->modalidad_pago,
            'forma_pago' => $c->forma_pago,
            'forma_pago_detalle' => $c->forma_pago_detalle,
            'tipo_reajuste' => $c->tipo_reajuste,
            'reajuste_valor' => $c->reajuste_valor !== null ? (float) $c->reajuste_valor : null,
            'reajuste_cada_meses' => $c->reajuste_cada_meses,
            'ultimo_reajuste_at' => $c->ultimo_reajuste_at?->toDateString(),
            'dia_pago' => $c->dia_pago,
            'proximo_pago' => $c->proximo_pago?->toDateString(),
            'ultimo_pago' => $c->ultimo_pago?->toDateString(),
            'observaciones' => $c->observaciones,
            'documento_ref' => $c->documento_ref,
            'propietarios' => $c->relationLoaded('propietarios') ? $c->propietarios->map(fn ($p) => [
                'id' => $p->id,
                'nombre' => $p->nombre,
                'documento' => $p->documento,
                'contacto' => $p->contacto,
                'participacion_pct' => $p->participacion_pct !== null ? (float) $p->participacion_pct : null,
                'rol' => $p->rol,
                'es_principal' => (bool) $p->es_principal,
                'observaciones' => $p->observaciones,
            ])->values() : [],
            'propietarios_count' => $c->relationLoaded('propietarios') ? $c->propietarios->count() : null,
            'archivo_nombre' => $c->archivo_nombre,
            'tiene_archivo' => (bool) $c->archivo_path,
            'dias_para_vencer' => $diasParaVencer,
            'pagos_pendientes_count' => (int) ($c->pagos_pendientes_count ?? 0),
            'pagos_atrasados_count' => (int) ($c->pagos_atrasados_count ?? 0),
            'created_at' => $c->created_at?->toISOString(),
            'updated_at' => $c->updated_at?->toISOString(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializePago(PagoServidumbre $p): array
    {
        return [
            'id' => $p->id,
            'contrato_servidumbre_id' => $p->contrato_servidumbre_id,
            'periodo' => $p->periodo,
            'fecha_programada' => $p->fecha_programada?->toDateString(),
            'fecha_pago' => $p->fecha_pago?->toDateString(),
            'monto' => $p->monto !== null ? (float) $p->monto : null,
            'moneda' => $p->moneda,
            'tipo_cambio' => $p->tipo_cambio !== null ? (float) $p->tipo_cambio : null,
            'monto_bob' => $p->monto_bob !== null ? (float) $p->monto_bob : null,
            'estado' => $p->estado,
            'comprobante' => $p->comprobante,
            'observaciones' => $p->observaciones,
        ];
    }

    /**
     * @return array<string,mixed>
     */
    private function serializeTipoCambio(TipoCambio $tc): array
    {
        return [
            'id' => $tc->id,
            'fecha' => $tc->fecha?->toDateString(),
            'moneda_origen' => $tc->moneda_origen,
            'moneda_destino' => $tc->moneda_destino,
            'tasa' => (float) $tc->tasa,
            'tasa_compra' => $tc->tasa_compra !== null ? (float) $tc->tasa_compra : null,
            'tasa_venta' => $tc->tasa_venta !== null ? (float) $tc->tasa_venta : null,
            'fuente' => $tc->fuente,
        ];
    }
}
