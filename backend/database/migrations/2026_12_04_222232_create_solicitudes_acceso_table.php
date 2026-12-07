<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('solicitudes_acceso', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120);
            $table->string('correo', 190);
            $table->string('area', 120)->nullable();
            $table->string('rol_solicitado', 40)->nullable();
            $table->text('motivo')->nullable();
            $table->string('estado', 20)->default('PENDIENTE'); // PENDIENTE | APROBADA | RECHAZADA
            $table->text('notas_admin')->nullable();
            $table->foreignId('revisado_por')->nullable()->constrained('operadores')->nullOnDelete();
            $table->timestampTz('revisado_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestampsTz();

            $table->index(['estado', 'created_at']);
            $table->index('correo');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('solicitudes_acceso');
    }
};
