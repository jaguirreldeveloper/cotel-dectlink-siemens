<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

#[Fillable([
    'id_celda',
    'propietario_nombre',
    'propietario_documento',
    'propietario_contacto',
    'cuenta_bancaria',
    'banco',
    'direccion_predio',
    'estado',
    'fecha_inicio',
    'fecha_fin',
    'vigencia_meses',
    'monto',
    'garantia_monto',
    'moneda',
    'tipo_cambio_referencial',
    'monto_bob_referencial',
    'modalidad_pago',
    'forma_pago',
    'forma_pago_detalle',
    'tipo_reajuste',
    'reajuste_valor',
    'reajuste_cada_meses',
    'ultimo_reajuste_at',
    'dia_pago',
    'proximo_pago',
    'ultimo_pago',
    'observaciones',
    'documento_ref',
    'archivo_path',
    'archivo_nombre',
])]
class ContratoServidumbre extends Model
{
    protected $table = 'contratos_servidumbre';

    public const ESTADOS = ['BORRADOR', 'VIGENTE', 'POR_VENCER', 'VENCIDO', 'RESCINDIDO'];

    public const MODALIDADES = ['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL', 'GLOBAL'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'fecha_inicio' => 'date',
            'fecha_fin' => 'date',
            'proximo_pago' => 'date',
            'ultimo_pago' => 'date',
            'monto' => 'decimal:2',
            'garantia_monto' => 'decimal:2',
            'tipo_cambio_referencial' => 'decimal:6',
            'monto_bob_referencial' => 'decimal:2',
            'reajuste_valor' => 'decimal:2',
            'vigencia_meses' => 'integer',
            'reajuste_cada_meses' => 'integer',
            'ultimo_reajuste_at' => 'date',
            'dia_pago' => 'integer',
        ];
    }

    public function celda(): BelongsTo
    {
        return $this->belongsTo(Cell::class, 'id_celda');
    }

    public function pagos(): HasMany
    {
        return $this->hasMany(PagoServidumbre::class, 'contrato_servidumbre_id');
    }

    public function propietarios(): HasMany
    {
        return $this->hasMany(ContratoServidumbrePropietario::class, 'contrato_servidumbre_id');
    }

    public function generarCronogramaFaltante(?int $horizonMonths = 12): int
    {
        $inicio = $this->fecha_inicio ? Carbon::parse($this->fecha_inicio) : now()->startOfDay();
        $fin = $this->fecha_fin ? Carbon::parse($this->fecha_fin) : null;
        if (! $fin) {
            $meses = $this->vigencia_meses ?: $horizonMonths ?: 12;
            $fin = $inicio->copy()->addMonths($meses);
        }
        // horizonte rodante: si no hay fecha_fin explicita, asegurar al menos N meses hacia adelante
        if (! $this->fecha_fin && $horizonMonths) {
            $horizonEnd = now()->startOfDay()->addMonths($horizonMonths);
            if ($fin->lt($horizonEnd)) {
                $fin = $horizonEnd;
            }
        }

        $stepMonths = match ($this->modalidad_pago) {
            'MENSUAL' => 1,
            'TRIMESTRAL' => 3,
            'SEMESTRAL' => 6,
            'ANUAL' => 12,
            'GLOBAL' => null,
            default => 1,
        };

        $created = 0;
        $cursor = $inicio->copy();
        $periodos = [];
        if ($stepMonths === null) {
            $periodos[] = $cursor->copy();
        } else {
            while ($cursor <= $fin && count($periodos) < 240) {
                $periodos[] = $cursor->copy();
                $cursor = $cursor->copy()->addMonths($stepMonths);
            }
        }

        foreach ($periodos as $fecha) {
            $fechaProgramada = $this->ajustarDiaPago($fecha);
            $periodo = $stepMonths === null ? 'GLOBAL' : $fechaProgramada->format('Y-m');
            $exists = $this->pagos()->where('periodo', $periodo)->exists();
            if ($exists) {
                continue;
            }
            $tc = $this->moneda === 'USD' ? ((float) ($this->tipo_cambio_referencial ?? TipoCambio::vigenteUsdBob()?->tasa ?? 0)) : null;
            $montoBob = $this->moneda === 'USD'
                ? (($tc && $this->monto !== null) ? round(((float) $this->monto) * $tc, 2) : null)
                : ($this->monto !== null ? round((float) $this->monto, 2) : null);
            $this->pagos()->create([
                'periodo' => $periodo,
                'fecha_programada' => $fechaProgramada->toDateString(),
                'monto' => $this->monto,
                'moneda' => $this->moneda ?? 'BOB',
                'tipo_cambio' => $tc ?: null,
                'monto_bob' => $montoBob,
                'estado' => $fechaProgramada->isPast() ? 'ATRASADO' : 'PENDIENTE',
            ]);
            $created++;
        }

        $this->syncProximoPago();

        return $created;
    }

    public function syncProximoPago(): void
    {
        $next = $this->pagos()
            ->whereIn('estado', ['PENDIENTE', 'ATRASADO'])
            ->whereNotNull('fecha_programada')
            ->orderBy('fecha_programada')
            ->first();
        $this->update(['proximo_pago' => $next?->fecha_programada]);
    }

    public function propagarMontoACuotasPendientes(?string $desdeFecha = null): int
    {
        $query = $this->pagos()
            ->where('estado', 'PENDIENTE');
        if ($desdeFecha) {
            $query->whereDate('fecha_programada', '>=', $desdeFecha);
        }

        $tc = $this->moneda === 'USD'
            ? ((float) ($this->tipo_cambio_referencial ?? TipoCambio::vigenteUsdBob()?->tasa ?? 0))
            : null;
        $montoBob = $this->moneda === 'USD'
            ? (($tc && $this->monto !== null) ? round(((float) $this->monto) * $tc, 2) : null)
            : ($this->monto !== null ? round((float) $this->monto, 2) : null);

        return $query->update([
            'monto' => $this->monto,
            'moneda' => $this->moneda ?? 'BOB',
            'tipo_cambio' => $tc ?: null,
            'monto_bob' => $montoBob,
        ]);
    }

    private function ajustarDiaPago(Carbon $fecha): Carbon
    {
        $dia = (int) ($this->dia_pago ?? 0);
        if ($dia < 1 || $dia > 31) {
            return $fecha->copy();
        }
        $candidato = $fecha->copy()->day(min($dia, $fecha->copy()->endOfMonth()->day));

        return $candidato;
    }
}
