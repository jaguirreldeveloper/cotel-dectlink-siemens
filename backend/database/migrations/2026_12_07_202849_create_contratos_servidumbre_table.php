<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contratos_servidumbre', function (Blueprint $table) {
            $table->id();
            $table->foreignId('id_celda')->constrained('celdas')->cascadeOnDelete();
            $table->string('propietario_nombre', 160);
            $table->string('propietario_documento', 40)->nullable();
            $table->string('propietario_contacto', 120)->nullable();
            $table->string('direccion_predio', 255)->nullable();
            $table->string('estado', 20)->default('VIGENTE'); // BORRADOR|VIGENTE|POR_VENCER|VENCIDO|RESCINDIDO
            $table->date('fecha_inicio')->nullable();
            $table->date('fecha_fin')->nullable();
            $table->unsignedInteger('vigencia_meses')->nullable();
            $table->decimal('monto', 12, 2)->nullable();
            $table->string('moneda', 10)->default('BOB');
            $table->string('modalidad_pago', 20)->default('MENSUAL'); // MENSUAL|TRIMESTRAL|SEMESTRAL|ANUAL|GLOBAL
            $table->unsignedSmallInteger('dia_pago')->nullable();
            $table->date('proximo_pago')->nullable();
            $table->date('ultimo_pago')->nullable();
            $table->text('observaciones')->nullable();
            $table->string('documento_ref', 255)->nullable();
            $table->timestampsTz();

            $table->index(['id_celda', 'estado']);
            $table->index(['estado', 'fecha_fin']);
            $table->index('proximo_pago');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contratos_servidumbre');
    }
};
