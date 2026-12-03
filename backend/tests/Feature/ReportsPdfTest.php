<?php

namespace Tests\Feature;

use App\Models\Operador;
use App\Support\OperatorToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\LaravelPdf\Facades\Pdf;
use Tests\TestCase;

class ReportsPdfTest extends TestCase
{
    use RefreshDatabase;

    private function token(Operador $op): string
    {
        return OperatorToken::generate($op);
    }

    public function test_reportes_pdf_requieren_permiso_y_generan_pdf(): void
    {
        $this->flushHeaders();
        $this->getJson('/api/reports/celdas/pdf')->assertStatus(401);

        $tecnico = Operador::factory()->create(['role' => 'TECNICO', 'permisos_extra' => [], 'permisos_denegados' => []]);
        $hTec = ['Authorization' => "Bearer {$this->token($tecnico)}"];
        $this->flushHeaders();
        $this->getJson('/api/reports/celdas/pdf', $hTec)->assertStatus(403);

        Pdf::fake();
        $super = Operador::factory()->superadmin()->create();
        $h = ['Authorization' => "Bearer {$this->token($super)}"];

        $this->withHeaders($h)->get('/api/reports/celdas/pdf?estado=ACTIVA&vista=general')->assertOk();
        Pdf::assertRespondedWithPdf(function ($pdf) {
            return $pdf->viewName === 'pdf.reports.celdas';
        });

        $this->withHeaders($h)->get('/api/reports/abonados/pdf')->assertOk();
        Pdf::assertRespondedWithPdf(function ($pdf) {
            return $pdf->viewName === 'pdf.reports.abonados';
        });

        $this->withHeaders($h)->get('/api/reports/auditoria/pdf')->assertOk();
        Pdf::assertRespondedWithPdf(function ($pdf) {
            return $pdf->viewName === 'pdf.reports.auditoria';
        });
    }
}
