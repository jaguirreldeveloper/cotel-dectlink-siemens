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
}
