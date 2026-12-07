<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pagos_servidumbre', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contrato_servidumbre_id')->constrained('contratos_servidumbre')->cascadeOnDelete();
            $table->string('periodo', 30)->nullable(); // ej. 2026-12, 2026-T4
            $table->date('fecha_programada')->nullable();
            $table->date('fecha_pago')->nullable();
            $table->decimal('monto', 12, 2)->nullable();
            $table->string('moneda', 10)->default('BOB');
            $table->string('estado', 20)->default('PENDIENTE'); // PENDIENTE|PAGADO|ATRASADO
            $table->string('comprobante', 120)->nullable();
            $table->text('observaciones')->nullable();
            $table->timestampsTz();

            $table->index(['contrato_servidumbre_id', 'estado']);
            $table->index(['estado', 'fecha_programada']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos_servidumbre');
    }
};
