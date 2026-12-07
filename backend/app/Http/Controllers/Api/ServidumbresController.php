<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cell;
use App\Models\ContratoServidumbre;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServidumbresController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ContratoServidumbre::query()
            ->with(['celda:id,codigo,nombre'])
            ->orderByRaw("CASE WHEN estado = 'VIGENTE' THEN 0 WHEN estado = 'POR_VENCER' THEN 1 WHEN estado = 'BORRADOR' THEN 2 WHEN estado = 'VENCIDO' THEN 3 ELSE 4 END")
            ->orderBy('fecha_fin');

        if ($request->filled('id_celda')) {
            $query->where('id_celda', (int) $request->integer('id_celda'));
        }
        if ($request->filled('estado')) {
            $query->where('estado', (string) $request->string('estado'));
        }
        if ($request->filled('q')) {
            $q = trim((string) $request->string('q'));
            $query->where(function ($sub) use ($q) {
                $sub->where('propietario_nombre', 'ilike', "%{$q}%")
                    ->orWhere('propietario_documento', 'ilike', "%{$q}%")
                    ->orWhere('direccion_predio', 'ilike', "%{$q}%");
            });
        }

        $items = $query->limit(500)->get()->map(fn (ContratoServidumbre $c) => $this->serialize($c));

        return response()->json(['contratos' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $this->assertCeldaExists($data['id_celda']);
        $contrato = ContratoServidumbre::create($data);
        $contrato->load('celda:id,codigo,nombre');

        return response()->json(['message' => 'Contrato de servidumbre creado.', 'contrato' => $this->serialize($contrato)], 201);
    }

    public function update(Request $request, ContratoServidumbre $contrato): JsonResponse
    {
        $data = $this->validated($request, $contrato->id);
        $this->assertCeldaExists($data['id_celda']);
        $contrato->update($data);
        $contrato->load('celda:id,codigo,nombre');

        return response()->json(['message' => 'Contrato de servidumbre actualizado.', 'contrato' => $this->serialize($contrato)]);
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
            'direccion_predio' => ['nullable', 'string', 'max:255'],
            'estado' => ['required', 'string', Rule::in(ContratoServidumbre::ESTADOS)],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'vigencia_meses' => ['nullable', 'integer', 'min:1', 'max:600'],
            'monto' => ['nullable', 'numeric', 'min:0'],
            'moneda' => ['nullable', 'string', 'max:10'],
            'modalidad_pago' => ['required', 'string', Rule::in(ContratoServidumbre::MODALIDADES)],
            'dia_pago' => ['nullable', 'integer', 'min:1', 'max:31'],
            'proximo_pago' => ['nullable', 'date'],
            'ultimo_pago' => ['nullable', 'date'],
            'observaciones' => ['nullable', 'string', 'max:2000'],
            'documento_ref' => ['nullable', 'string', 'max:255'],
        ]);

        $data['moneda'] = $data['moneda'] ?? 'BOB';
        return $data;
    }

    private function assertCeldaExists(int $id): void
    {
        Cell::query()->whereKey($id)->firstOrFail();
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
            'direccion_predio' => $c->direccion_predio,
            'estado' => $c->estado,
            'fecha_inicio' => $c->fecha_inicio?->toDateString(),
            'fecha_fin' => $c->fecha_fin?->toDateString(),
            'vigencia_meses' => $c->vigencia_meses,
            'monto' => $c->monto !== null ? (float) $c->monto : null,
            'moneda' => $c->moneda,
            'modalidad_pago' => $c->modalidad_pago,
            'dia_pago' => $c->dia_pago,
            'proximo_pago' => $c->proximo_pago?->toDateString(),
            'ultimo_pago' => $c->ultimo_pago?->toDateString(),
            'observaciones' => $c->observaciones,
            'documento_ref' => $c->documento_ref,
            'dias_para_vencer' => $diasParaVencer,
            'created_at' => $c->created_at?->toISOString(),
            'updated_at' => $c->updated_at?->toISOString(),
        ];
    }
}
