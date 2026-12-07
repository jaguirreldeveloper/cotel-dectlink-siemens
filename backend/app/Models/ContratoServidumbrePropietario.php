<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'contrato_servidumbre_id',
    'nombre',
    'documento',
    'contacto',
    'participacion_pct',
    'rol',
    'es_principal',
    'observaciones',
])]
class ContratoServidumbrePropietario extends Model
{
    protected $table = 'contrato_servidumbre_propietarios';

    protected function casts(): array
    {
        return [
            'participacion_pct' => 'decimal:2',
            'es_principal' => 'boolean',
        ];
    }

    public function contrato(): BelongsTo
    {
        return $this->belongsTo(ContratoServidumbre::class, 'contrato_servidumbre_id');
    }
}
