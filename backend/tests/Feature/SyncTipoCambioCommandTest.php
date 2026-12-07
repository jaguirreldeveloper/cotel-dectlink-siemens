<?php

namespace Tests\Feature;

use App\Models\TipoCambio;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SyncTipoCambioCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_sincroniza_tipo_cambio_desde_json(): void
    {
        Http::fake([
            'example.test/*' => Http::response(['compra' => '6.86', 'venta' => '6.96'], 200),
        ]);

        $this->artisan('servidumbre:sync-tipo-cambio', ['--url' => 'https://example.test/tc'])
            ->assertSuccessful();

        $tc = TipoCambio::vigenteUsdBob();
        $this->assertNotNull($tc);
        $this->assertSame('6.960000', (string) $tc->tasa);
        $this->assertSame('6.860000', (string) $tc->tasa_compra);
        $this->assertSame('6.960000', (string) $tc->tasa_venta);
    }
}
