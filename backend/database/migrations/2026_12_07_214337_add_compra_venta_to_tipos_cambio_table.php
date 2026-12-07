<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tipos_cambio', function (Blueprint $table) {
            $table->decimal('tasa_compra', 12, 6)->nullable()->after('tasa');
            $table->decimal('tasa_venta', 12, 6)->nullable()->after('tasa_compra');
        });
    }

    public function down(): void
    {
        Schema::table('tipos_cambio', function (Blueprint $table) {
            $table->dropColumn(['tasa_compra', 'tasa_venta']);
        });
    }
};
