<?php

namespace Tests\Feature;

use App\Models\Cell;
use App\Models\ContratoServidumbre;
use App\Models\Operador;
use App\Support\OperatorToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ServidumbresApiTest extends TestCase
{
    use RefreshDatabase;

    private function token(Operador $op): string
    {
        return OperatorToken::generate($op);
    }

    public function test_puede_crear_listar_y_registrar_pago_de_servidumbre(): void
    {
        $admin = Operador::factory()->superadmin()->create();
        $h = ['Authorization' => "Bearer {$this->token($admin)}"];
        $cell = Cell::factory()->create();

        $create = $this->postJson('/api/servidumbres', [
            'id_celda' => $cell->id,
            'propietario_nombre' => 'Juan Perez',
            'estado' => 'VIGENTE',
            'modalidad_pago' => 'MENSUAL',
            'monto' => 1500,
            'moneda' => 'BOB',
            'fecha_inicio' => '2026-01-01',
            'fecha_fin' => '2026-12-31',
        ], $h);

        $create->assertCreated()->assertJsonPath('contrato.propietario_nombre', 'Juan Perez');
        $contratoId = $create->json('contrato.id');

        $this->getJson('/api/servidumbres?id_celda='.$cell->id, $h)
            ->assertOk()
            ->assertJsonCount(1, 'contratos')
            ->assertJsonPath('contratos.0.id', $contratoId);

        $pago = $this->postJson("/api/servidumbres/{$contratoId}/pagos", [
            'periodo' => '2026-01',
            'fecha_programada' => '2026-01-05',
            'monto' => 1500,
            'moneda' => 'BOB',
            'estado' => 'PENDIENTE',
        ], $h);

        $pago->assertCreated()->assertJsonPath('pago.estado', 'PENDIENTE');

        $this->getJson("/api/servidumbres/{$contratoId}/pagos", $h)
            ->assertOk()
            ->assertJsonCount(1, 'pagos');
    }

    public function test_resumen_devuelve_contadores(): void
    {
        $admin = Operador::factory()->superadmin()->create();
        $h = ['Authorization' => "Bearer {$this->token($admin)}"];
        $cell = Cell::factory()->create();
        ContratoServidumbre::create([
            'id_celda' => $cell->id,
            'propietario_nombre' => 'Propietario',
            'estado' => 'VIGENTE',
            'modalidad_pago' => 'MENSUAL',
            'monto' => 1000,
            'moneda' => 'BOB',
            'fecha_fin' => now()->addDays(10)->toDateString(),
        ]);

        $this->getJson('/api/servidumbres/resumen', $h)
            ->assertOk()
            ->assertJsonPath('resumen.vigentes', 1)
            ->assertJsonPath('resumen.por_vencer_30', 1);
    }
}
