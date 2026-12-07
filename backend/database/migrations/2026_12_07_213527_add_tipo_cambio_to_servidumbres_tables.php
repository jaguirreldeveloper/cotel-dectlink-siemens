<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->decimal('tipo_cambio_referencial', 12, 6)->nullable()->after('moneda');
            $table->decimal('monto_bob_referencial', 12, 2)->nullable()->after('tipo_cambio_referencial');
        });

        Schema::table('pagos_servidumbre', function (Blueprint $table) {
            $table->decimal('tipo_cambio', 12, 6)->nullable()->after('moneda');
            $table->decimal('monto_bob', 12, 2)->nullable()->after('tipo_cambio');
        });
    }

    public function down(): void
    {
        Schema::table('pagos_servidumbre', function (Blueprint $table) {
            $table->dropColumn(['tipo_cambio', 'monto_bob']);
        });
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->dropColumn(['tipo_cambio_referencial', 'monto_bob_referencial']);
        });
    }
};
