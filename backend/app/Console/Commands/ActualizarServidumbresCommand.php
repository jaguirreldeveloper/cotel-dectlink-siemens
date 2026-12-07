<?php

namespace App\Console\Commands;

use App\Models\ContratoServidumbre;
use App\Models\PagoServidumbre;
use Illuminate\Console\Command;

class ActualizarServidumbresCommand extends Command
{
    protected $signature = 'servidumbre:actualizar-estados';

    protected $description = 'Actualiza estados de contratos/pagos de servidumbre (vencidos, por vencer, pagos atrasados)';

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

        $this->info("Pagos marcados como ATRASADO: {$pagosAtrasados}");
        $this->info("Contratos marcados como VENCIDO: {$contratosVencidos}");
        $this->info("Contratos marcados como POR_VENCER: {$contratosPorVencer}");

        return self::SUCCESS;
    }
}
