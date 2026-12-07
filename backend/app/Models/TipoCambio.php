<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['fecha', 'moneda_origen', 'moneda_destino', 'tasa', 'tasa_compra', 'tasa_venta', 'fuente', 'activo'])]
class TipoCambio extends Model
{
    protected $table = 'tipos_cambio';

    protected function casts(): array
    {
        return [
            'fecha' => 'date',
            'tasa' => 'decimal:6',
            'tasa_compra' => 'decimal:6',
            'tasa_venta' => 'decimal:6',
            'activo' => 'boolean',
        ];
    }

    public static function vigenteUsdBob(): ?self
    {
        return self::query()
            ->where('moneda_origen', 'USD')
            ->where('moneda_destino', 'BOB')
            ->where('activo', true)
            ->orderByDesc('fecha')
            ->orderByDesc('id')
            ->first();
    }
}
