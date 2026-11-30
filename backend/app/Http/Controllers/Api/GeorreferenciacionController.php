<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\CoordinateImportService;
use App\Support\OperatorToken;
use App\Support\PadronCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** Carga y regeneración de coordenadas de celdas y abonados. */
class GeorreferenciacionController extends Controller
{
    public function status(CoordinateImportService $servicio): JsonResponse
    {
        return response()->json($servicio->status());
    }

    public function preview(Request $request, CoordinateImportService $servicio): JsonResponse
    {
        $validado = $request->validate([
            'tipo' => ['required', 'string', 'in:celdas,abonados'],
            'csv' => ['required', 'string'],
        ]);

        try {
            return response()->json($servicio->preview($validado['tipo'], $validado['csv']));
        } catch (RuntimeException $exception) {
            return response()->json(['error' => $exception->getMessage()], 422);
        }
    }

    public function apply(Request $request, CoordinateImportService $servicio): JsonResponse
    {
        $validado = $request->validate([
            'tipo' => ['required', 'string', 'in:celdas,abonados'],
            'csv' => ['required', 'string'],
        ]);

        OperatorToken::resolve($request);

        try {
            $resultado = $servicio->apply($validado['tipo'], $validado['csv']);
        } catch (RuntimeException $exception) {
            return response()->json(['error' => $exception->getMessage()], 422);
        }

        PadronCache::clear();

        return response()->json($resultado);
    }

    public function recalcular(Request $request, CoordinateImportService $servicio): JsonResponse
    {
        OperatorToken::resolve($request);

        $resultado = $servicio->recalcular();
        PadronCache::clear();

        return response()->json($resultado);
    }
}
