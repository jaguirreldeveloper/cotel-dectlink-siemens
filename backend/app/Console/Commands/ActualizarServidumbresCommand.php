<?php

namespace App\Console\Commands;

use App\Models\ContratoServidumbre;
use App\Models\PagoServidumbre;
use Illuminate\Console\Command;

class ActualizarServidumbresCommand extends Command
{
    protected $signature = 'servidumbre:actualizar-estados';

    protected $description = 'Actualiza estados de contratos/pagos de servidumbre (vencidos, por vencer, pagos atrasados, reajustes)';

    public function handle(): int
    {
        $hoy = now()->startOfDay();

        $pagosAtrasados = PagoServidumbre::query()
            ->where('estado', 'PENDIENTE')
            ->whereNotNull('fecha_programada')
            ->whereDate('fecha_programada', '<', $hoy)
            ->update(['estado' => 'ATRASADO']);

        $contratosVencidos = ContratoServidumbre::query()
            ->whereIn('estado', ['VIGENTE', 'POR_VENCER'])
            ->whereNotNull('fecha_fin')
            ->whereDate('fecha_fin', '<', $hoy)
            ->update(['estado' => 'VENCIDO']);

        $contratosPorVencer = ContratoServidumbre::query()
            ->where('estado', 'VIGENTE')
            ->whereNotNull('fecha_fin')
            ->whereDate('fecha_fin', '>=', $hoy)
            ->whereDate('fecha_fin', '<=', $hoy->copy()->addDays(30))
            ->update(['estado' => 'POR_VENCER']);

        $reajustesAplicados = 0;
        ContratoServidumbre::query()
            ->where('estado', 'VIGENTE')
            ->whereIn('tipo_reajuste', ['FIJO', 'IPC'])
            ->whereNotNull('reajuste_valor')
            ->whereNotNull('reajuste_cada_meses')
            ->whereNotNull('monto')
            ->get()
            ->each(function (ContratoServidumbre $c) use ($hoy, &$reajustesAplicados): void {
                $valor = (float) $c->reajuste_valor;
                $meses = (int) $c->reajuste_cada_meses;
                $monto = (float) $c->monto;
                if ($valor <= 0 || $meses <= 0 || $monto <= 0) {
                    return;
                }
                $base = $c->ultimo_reajuste_at ?? $c->fecha_inicio;
                if (! $base) {
                    return;
                }
                $proximo = $base->copy()->addMonths($meses);
                if ($proximo->lte($hoy)) {
                    $nuevo = round($monto * (1 + ($valor / 100)), 2);
                    $c->update(['monto' => $nuevo, 'ultimo_reajuste_at' => $hoy->toDateString()]);
                    $c->propagarMontoACuotasPendientes($hoy->toDateString());
                    $reajustesAplicados++;
                }
            });

        $this->info("Pagos marcados como ATRASADO: {$pagosAtrasados}");
        $this->info("Contratos marcados como VENCIDO: {$contratosVencidos}");
        $this->info("Contratos marcados como POR_VENCER: {$contratosPorVencer}");
        $cronogramasCreados = 0;
        ContratoServidumbre::query()
            ->whereIn('estado', ['VIGENTE', 'POR_VENCER'])
            ->whereNotNull('fecha_inicio')
            ->whereNotNull('monto')
            ->get()
            ->each(function (ContratoServidumbre $c) use (&$cronogramasCreados): void {
                $cronogramasCreados += $c->generarCronogramaFaltante(12);
            });

        $this->info("Reajustes automáticos aplicados: {$reajustesAplicados}");
        $this->info("Pagos de cronograma auto-generados: {$cronogramasCreados}");

        return self::SUCCESS;
    }
}
