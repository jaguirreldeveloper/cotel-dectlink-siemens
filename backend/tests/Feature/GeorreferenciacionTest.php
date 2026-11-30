<?php

namespace Tests\Feature;

use App\Models\Cell;
use App\Models\Operador;
use App\Models\Subscriber;
use App\Support\OperatorToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Endpoints del módulo de georreferenciación. */
class GeorreferenciacionTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, string>
     */
    private function headers(): array
    {
        $operador = Operador::factory()->admin()->create();

        return ['Authorization' => 'Bearer '.OperatorToken::generate($operador)];
    }

    public function test_preview_y_apply_celdas_y_abonados(): void
    {
        $celda = Cell::factory()->create(['latitud' => -16.5, 'longitud' => -68.2]);
        $abonado = Subscriber::factory()->create([
            'id_celda' => $celda->id,
            'precision_gps' => 'SIN_DATO',
        ]);

        $csvCeldas = "id,latitud,longitud,precision_gps\n{$celda->id},-16.526944,-68.156389,CALIBRADO_MAPA";
        $preview = $this->postJson('/api/georreferenciacion/preview', [
            'tipo' => 'celdas',
            'csv' => $csvCeldas,
        ], $this->headers())->assertOk()->json();

        $this->assertSame('ACTUALIZAR', $preview['filas'][0]['accion']);
        $this->assertSame(1, $preview['conteo']['ACTUALIZAR']);

        $this->postJson('/api/georreferenciacion/apply', [
            'tipo' => 'celdas',
            'csv' => $csvCeldas,
        ], $this->headers())->assertOk()->assertJsonPath('aplicadas', 1);

        $this->assertSame(-16.526944, (float) $celda->fresh()->latitud);
        $this->assertSame(1, DB::table('infraestructura_bitacora')
            ->where('tabla', 'celdas')->where('registro_id', $celda->id)->where('accion', 'MODIFICAR')->count());

        $csvAbonados = "nro,latitud,longitud,precision_gps\n{$abonado->nro},-16.51,-68.21,GPS_CAMPO_ALTA";
        $this->postJson('/api/georreferenciacion/apply', [
            'tipo' => 'abonados',
            'csv' => $csvAbonados,
        ], $this->headers())->assertOk()->assertJsonPath('aplicadas', 1);

        $this->assertSame(-16.51, (float) $abonado->fresh()->lat);
        $this->assertSame('GPS_CAMPO_ALTA', $abonado->fresh()->precision_gps);
    }

    public function test_recalcular_protege_coordenadas_calibradas(): void
    {
        $celda = Cell::factory()->create(['latitud' => -16.496, 'longitud' => -68.14]);
        $estimada = Subscriber::factory()->create([
            'id_celda' => $celda->id,
            'lat' => -16.49,
            'lng' => -68.14,
            'precision_gps' => 'CATASTRO_ESTIMADO',
        ]);
        $calibrada = Subscriber::factory()->create([
            'id_celda' => $celda->id,
            'lat' => -16.5,
            'lng' => -68.15,
            'precision_gps' => 'GPS_CAMPO_ALTA',
        ]);

        $respuesta = $this->postJson('/api/georreferenciacion/recalcular', [], $this->headers())
            ->assertOk()->json();

        $this->assertSame(1, $respuesta['recalculadas']);
        $this->assertSame(1, $respuesta['protegidas']);
        $this->assertNotSame(-16.49, (float) $estimada->fresh()->lat);
        $this->assertSame(-16.5, (float) $calibrada->fresh()->lat);
    }

    public function test_status_expone_cobertura(): void
    {
        $celda = Cell::factory()->create(['latitud' => -16.5, 'longitud' => -68.2]);
        Subscriber::factory()->create(['id_celda' => $celda->id, 'lat' => -16.5, 'lng' => -68.2]);

        $estado = $this->getJson('/api/georreferenciacion/status', $this->headers())
            ->assertOk()->json();

        $this->assertSame(1, $estado['celdas']);
        $this->assertSame(1, $estado['abonados']);
        $this->assertArrayHasKey('estimadas', $estado);
        $this->assertArrayHasKey('reales', $estado);
    }
}
