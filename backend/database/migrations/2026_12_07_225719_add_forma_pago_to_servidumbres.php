<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->string('forma_pago', 30)->nullable()->after('modalidad_pago'); // EFECTIVO|DEPOSITO_BANCARIO|CHEQUE|TRANSFERENCIA|OTRO
            $table->string('forma_pago_detalle', 255)->nullable()->after('forma_pago');
        });

        Schema::table('pagos_servidumbre', function (Blueprint $table) {
            $table->string('metodo_pago', 30)->nullable()->after('estado'); // EFECTIVO|DEPOSITO_BANCARIO|CHEQUE|TRANSFERENCIA|OTRO
            $table->string('referencia_pago', 120)->nullable()->after('metodo_pago');
            $table->string('banco_pago', 120)->nullable()->after('referencia_pago');
            $table->string('beneficiario_nombre', 160)->nullable()->after('banco_pago');
            $table->string('beneficiario_documento', 40)->nullable()->after('beneficiario_nombre');
            $table->boolean('pago_con_poder')->default(false)->after('beneficiario_documento');
            $table->string('poder_representante_nombre', 160)->nullable()->after('pago_con_poder');
            $table->string('poder_representante_documento', 40)->nullable()->after('poder_representante_nombre');
            $table->string('poder_referencia', 120)->nullable()->after('poder_representante_documento');
        });
    }

    public function down(): void
    {
        Schema::table('pagos_servidumbre', function (Blueprint $table) {
            $table->dropColumn([
                'metodo_pago', 'referencia_pago', 'banco_pago', 'beneficiario_nombre', 'beneficiario_documento',
                'pago_con_poder', 'poder_representante_nombre', 'poder_representante_documento', 'poder_referencia',
            ]);
        });
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->dropColumn(['forma_pago', 'forma_pago_detalle']);
        });
    }
};
