<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'nombre', 'correo', 'area', 'rol_solicitado', 'motivo', 'estado',
    'notas_admin', 'revisado_por', 'revisado_at', 'ip',
])]
class SolicitudAcceso extends Model
{
    protected $table = 'solicitudes_acceso';

    public const ESTADO_PENDIENTE = 'PENDIENTE';

    public const ESTADO_APROBADA = 'APROBADA';

    public const ESTADO_RECHAZADA = 'RECHAZADA';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'revisado_at' => 'datetime',
        ];
    }

    public function revisor(): BelongsTo
    {
        return $this->belongsTo(Operador::class, 'revisado_por');
    }
}
