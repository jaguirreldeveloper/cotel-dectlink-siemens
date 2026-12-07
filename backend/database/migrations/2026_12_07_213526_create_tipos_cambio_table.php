<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tipos_cambio', function (Blueprint $table) {
            $table->id();
            $table->date('fecha');
            $table->string('moneda_origen', 10)->default('USD');
            $table->string('moneda_destino', 10)->default('BOB');
            $table->decimal('tasa', 12, 6);
            $table->string('fuente', 60)->nullable(); // MANUAL, BCB, etc.
            $table->boolean('activo')->default(true);
            $table->timestampsTz();
            $table->unique(['fecha', 'moneda_origen', 'moneda_destino']);
            $table->index(['activo', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tipos_cambio');
    }
};
