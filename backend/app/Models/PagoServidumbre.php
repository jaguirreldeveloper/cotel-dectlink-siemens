<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'contrato_servidumbre_id',
    'periodo',
    'fecha_programada',
    'fecha_pago',
    'monto',
    'moneda',
    'tipo_cambio',
    'monto_bob',
    'estado',
    'comprobante',
    'observaciones',
])]
class PagoServidumbre extends Model
{
    protected $table = 'pagos_servidumbre';

    public const ESTADOS = ['PENDIENTE', 'PAGADO', 'ATRASADO'];

    protected function casts(): array
    {
        return [
            'fecha_programada' => 'date',
            'fecha_pago' => 'date',
            'monto' => 'decimal:2',
            'tipo_cambio' => 'decimal:6',
            'monto_bob' => 'decimal:2',
        ];
    }

    public function contrato(): BelongsTo
    {
        return $this->belongsTo(ContratoServidumbre::class, 'contrato_servidumbre_id');
    }
}
