<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Los titulares importados del Excel traían 0x1F en lugar de Ñ. */
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(file_get_contents(database_path('sql/20261130140727_sanitizar_caracteres_control_clientes.sql')));
    }

    public function down(): void
    {
        // No reversible: los caracteres originales del Excel no se pueden reconstruir.
    }
};
