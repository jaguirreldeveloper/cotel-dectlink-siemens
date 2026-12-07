<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'id_celda',
    'propietario_nombre',
    'propietario_documento',
    'propietario_contacto',
    'direccion_predio',
    'estado',
    'fecha_inicio',
    'fecha_fin',
    'vigencia_meses',
    'monto',
    'moneda',
    'modalidad_pago',
    'dia_pago',
    'proximo_pago',
    'ultimo_pago',
    'observaciones',
    'documento_ref',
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
            'vigencia_meses' => 'integer',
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
}
