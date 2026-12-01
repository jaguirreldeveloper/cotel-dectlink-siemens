<?php

namespace Tests\Feature;

use App\Models\Cell;
use App\Models\Operador;
use App\Support\OperatorToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Regresión: los campos del formulario de celda deben persistirse en alta/edición. */
class CellFormPersistenceTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, string> */
    private function headers(): array
    {
        $operador = Operador::factory()->superadmin()->create();

        return ['Authorization' => 'Bearer '.OperatorToken::generate($operador)];
    }

    public function test_update_persists_electrical_status_and_technical_fields(): void
    {
        $cell = Cell::factory()->create([
            'id' => 3,
            'estado' => 'SUSPENDIDA',
            'estado_energia' => 'APAGADA',
            'activo' => true,
        ]);

        $this->patchJson('/api/cells/'.$cell->id, [
            'nombre' => 'CELDA EDITADA',
            'estado' => 'SUSPENDIDA',
            'estado_energia' => 'APAGADA',
            'activo' => false,
            'codigo_dpi' => '6_3',
            'numero_medidor' => '440800',
            'resistencia_tierra_ohm' => 12.5,
            'corriente_flotante_a' => 1.25,
            'corriente_carga_a' => 2.5,
            'observaciones' => 'Cambio revisado en panel administrativo',
            'motivo_estado' => 'Mantenimiento',
        ], $this->headers())->assertOk();

        $fresh = $cell->fresh();
        $this->assertNotNull($fresh);
        $this->assertSame('CELDA EDITADA', $fresh->nombre);
        $this->assertSame('SUSPENDIDA', $fresh->estado);
        $this->assertSame('APAGADA', $fresh->estado_energia);
        $this->assertFalse($fresh->activo);
        $this->assertSame('6_3', $fresh->codigo_dpi);
        $this->assertSame('440800', $fresh->numero_medidor);
        $this->assertSame(12.5, $fresh->resistencia_tierra_ohm);
        $this->assertSame(1.25, $fresh->corriente_flotante_a);
        $this->assertSame(2.5, $fresh->corriente_carga_a);
        $this->assertSame('Cambio revisado en panel administrativo', $fresh->observaciones);
        $this->assertSame('Mantenimiento', $fresh->motivo_estado);
    }

    public function test_update_accepts_any_valid_electrical_status_value_and_persists_it(): void
    {
        $cell = Cell::factory()->create([
            'estado' => 'SUSPENDIDA',
            'estado_energia' => 'APAGADA',
        ]);

        $this->patchJson('/api/cells/'.$cell->id, [
            'estado_energia' => 'SIN_ENERGIA',
        ], $this->headers())->assertOk();

        $this->assertSame('SIN_ENERGIA', $cell->fresh()?->estado_energia);
    }

    public function test_store_persists_electrical_status_and_technical_fields(): void
    {
        $this->postJson('/api/cells', [
            'id' => 9100,
            'codigo' => 'RFP-ELA-100',
            'nombre' => 'CELDA NUEVA',
            'departamento' => 'LA PAZ',
            'municipio' => 'EL ALTO',
            'estado' => 'SUSPENDIDA',
            'estado_energia' => 'APAGADA',
            'activo' => false,
            'codigo_dpi' => '6_100',
            'numero_medidor' => '99100',
            'resistencia_tierra_ohm' => 3.5,
            'corriente_flotante_a' => 0.75,
            'corriente_carga_a' => 1.5,
            'observaciones' => 'Alta con ficha técnica',
            'motivo_estado' => 'Creada inactiva',
        ], $this->headers())->assertCreated();

        $cell = Cell::query()->findOrFail(9100);
        $this->assertSame('SUSPENDIDA', $cell->estado);
        $this->assertSame('APAGADA', $cell->estado_energia);
        $this->assertFalse($cell->activo);
        $this->assertSame('6_100', $cell->codigo_dpi);
        $this->assertSame('99100', $cell->numero_medidor);
        $this->assertSame(3.5, $cell->resistencia_tierra_ohm);
        $this->assertSame(0.75, $cell->corriente_flotante_a);
        $this->assertSame(1.5, $cell->corriente_carga_a);
        $this->assertSame('Alta con ficha técnica', $cell->observaciones);
        $this->assertSame('Creada inactiva', $cell->motivo_estado);
    }
}
