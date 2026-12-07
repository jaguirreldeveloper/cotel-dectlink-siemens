<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->string('cuenta_bancaria', 120)->nullable()->after('propietario_contacto');
            $table->string('banco', 120)->nullable()->after('cuenta_bancaria');
            $table->decimal('garantia_monto', 12, 2)->nullable()->after('monto');
            $table->string('tipo_reajuste', 20)->nullable()->after('modalidad_pago'); // NINGUNO|FIJO|IPC
            $table->decimal('reajuste_valor', 8, 2)->nullable()->after('tipo_reajuste');
            $table->unsignedSmallInteger('reajuste_cada_meses')->nullable()->after('reajuste_valor');
        });
    }

    public function down(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->dropColumn(['cuenta_bancaria', 'banco', 'garantia_monto', 'tipo_reajuste', 'reajuste_valor', 'reajuste_cada_meses']);
        });
    }
};
