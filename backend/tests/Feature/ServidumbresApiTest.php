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

        // El cronograma se auto-genera al crear contrato VIGENTE (12 meses: 2026-01..2026-12)
        $this->getJson("/api/servidumbres/{$contratoId}/pagos", $h)
            ->assertOk()
            ->assertJsonCount(12, 'pagos');

        $pago = $this->postJson("/api/servidumbres/{$contratoId}/pagos", [
            'periodo' => '2027-01',
            'fecha_programada' => '2027-01-05',
            'monto' => 1500,
            'moneda' => 'BOB',
            'estado' => 'PENDIENTE',
        ], $h);

        $pago->assertCreated()->assertJsonPath('pago.estado', 'PENDIENTE');

        $this->getJson("/api/servidumbres/{$contratoId}/pagos", $h)
            ->assertOk()
            ->assertJsonCount(13, 'pagos');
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

    public function test_gerente_puede_ver_pero_no_gestionar_servidumbres(): void
    {
        $gerente = Operador::factory()->gerenteDeArea()->create();
        $h = ['Authorization' => "Bearer {$this->token($gerente)}"];
        $cell = Cell::factory()->create();

        $this->getJson('/api/servidumbres?id_celda='.$cell->id, $h)->assertOk();

        $this->postJson('/api/servidumbres', [
            'id_celda' => $cell->id,
            'propietario_nombre' => 'No permitido',
            'estado' => 'VIGENTE',
            'modalidad_pago' => 'MENSUAL',
        ], $h)->assertForbidden();
    }

    public function test_genera_cronograma_y_aplica_reajuste(): void
    {
        $admin = Operador::factory()->superadmin()->create();
        $h = ['Authorization' => "Bearer {$this->token($admin)}"];
        $cell = Cell::factory()->create();
        $contrato = ContratoServidumbre::create([
            'id_celda' => $cell->id,
            'propietario_nombre' => 'Propietario',
            'estado' => 'VIGENTE',
            'modalidad_pago' => 'MENSUAL',
            'monto' => 1000,
            'moneda' => 'BOB',
            'fecha_inicio' => '2026-01-01',
            'fecha_fin' => '2026-03-31',
            'tipo_reajuste' => 'FIJO',
            'reajuste_valor' => 10,
            'reajuste_cada_meses' => 6,
        ]);

        $this->postJson("/api/servidumbres/{$contrato->id}/generar-cronograma", [], $h)
            ->assertOk()
            ->assertJsonPath('created', 3);

        $this->getJson("/api/servidumbres/{$contrato->id}/pagos", $h)
            ->assertOk()
            ->assertJsonCount(3, 'pagos');

        $this->postJson("/api/servidumbres/{$contrato->id}/aplicar-reajuste", [], $h)
            ->assertOk()
            ->assertJsonPath('monto', 1100);

        $contrato->refresh();
        $this->assertSame('1100.00', (string) $contrato->monto);
        $this->assertNotNull($contrato->ultimo_reajuste_at);
    }
}
