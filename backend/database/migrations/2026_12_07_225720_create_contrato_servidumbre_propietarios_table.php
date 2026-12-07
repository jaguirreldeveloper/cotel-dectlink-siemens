<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contrato_servidumbre_propietarios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contrato_servidumbre_id')->constrained('contratos_servidumbre')->cascadeOnDelete();
            $table->string('nombre', 160);
            $table->string('documento', 40)->nullable();
            $table->string('contacto', 120)->nullable();
            $table->decimal('participacion_pct', 5, 2)->nullable();
            $table->string('rol', 20)->default('TITULAR'); // TITULAR|COTITULAR|REPRESENTANTE|CONTACTO
            $table->boolean('es_principal')->default(false);
            $table->text('observaciones')->nullable();
            $table->timestampsTz();
            $table->index(['contrato_servidumbre_id', 'es_principal'], 'csp_contrato_principal_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contrato_servidumbre_propietarios');
    }
};
