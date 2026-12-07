<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SolicitudAcceso;
use App\Support\OperatorToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AccessRequestController extends Controller
{
    /**
     * POST /api/auth/access-requests (público, rate-limited)
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'correo' => ['required', 'string', 'email', 'max:190'],
            'area' => ['nullable', 'string', 'max:120'],
            'rol_solicitado' => ['nullable', 'string', 'max:40'],
            'motivo' => ['nullable', 'string', 'max:1000'],
        ], [
            'nombre.required' => 'El nombre es requerido.',
            'correo.required' => 'El correo es requerido.',
            'correo.email' => 'Ingresa un correo válido.',
        ]);

        $correo = mb_strtolower(trim((string) $validated['correo']));

        $pendiente = SolicitudAcceso::query()
            ->where('correo', $correo)
            ->where('estado', SolicitudAcceso::ESTADO_PENDIENTE)
            ->where('created_at', '>=', now()->subDay())
            ->exists();

        if ($pendiente) {
            return response()->json([
                'message' => 'Ya existe una solicitud pendiente para este correo. Un administrador la revisará.',
            ], 202);
        }

        SolicitudAcceso::query()->create([
            'nombre' => trim((string) $validated['nombre']),
            'correo' => $correo,
            'area' => isset($validated['area']) ? trim((string) $validated['area']) : null,
            'rol_solicitado' => isset($validated['rol_solicitado']) ? trim((string) $validated['rol_solicitado']) : null,
            'motivo' => isset($validated['motivo']) ? trim((string) $validated['motivo']) : null,
            'estado' => SolicitudAcceso::ESTADO_PENDIENTE,
            'ip' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Solicitud recibida. Un administrador revisará tu acceso.',
        ], 201);
    }

    /**
     * GET /api/access-requests (admin)
     */
    public function index(Request $request): JsonResponse
    {
        $estado = $request->query('estado');
        $query = SolicitudAcceso::query()
            ->with(['revisor:id,nombre,email'])
            ->orderByDesc('created_at');

        if (is_string($estado) && $estado !== '') {
            $query->where('estado', $estado);
        }

        $items = $query->limit(200)->get()->map(fn (SolicitudAcceso $s) => [
            'id' => $s->id,
            'nombre' => $s->nombre,
            'correo' => $s->correo,
            'area' => $s->area,
            'rolSolicitado' => $s->rol_solicitado,
            'motivo' => $s->motivo,
            'estado' => $s->estado,
            'notasAdmin' => $s->notas_admin,
            'revisadoPor' => $s->revisor?->nombre ?? $s->revisor?->email,
            'revisadoAt' => $s->revisado_at?->toISOString(),
            'createdAt' => $s->created_at?->toISOString(),
        ])->values();

        return response()->json(['solicitudes' => $items]);
    }

    /**
     * PATCH /api/access-requests/{solicitud} (admin)
     */
    public function update(Request $request, SolicitudAcceso $solicitud): JsonResponse
    {
        $validated = $request->validate([
            'estado' => ['required', 'string', Rule::in([SolicitudAcceso::ESTADO_APROBADA, SolicitudAcceso::ESTADO_RECHAZADA, SolicitudAcceso::ESTADO_PENDIENTE])],
            'notas_admin' => ['nullable', 'string', 'max:1000'],
        ]);

        $operador = OperatorToken::resolve($request);

        $solicitud->estado = $validated['estado'];
        $solicitud->notas_admin = isset($validated['notas_admin']) ? trim((string) $validated['notas_admin']) : $solicitud->notas_admin;
        $solicitud->revisado_por = $operador?->id;
        $solicitud->revisado_at = now();
        $solicitud->save();

        return response()->json([
            'message' => 'Solicitud actualizada.',
            'solicitud' => [
                'id' => $solicitud->id,
                'estado' => $solicitud->estado,
                'notasAdmin' => $solicitud->notas_admin,
                'revisadoAt' => $solicitud->revisado_at?->toISOString(),
            ],
        ]);
    }
}
