<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->string('archivo_path', 255)->nullable()->after('documento_ref');
            $table->string('archivo_nombre', 255)->nullable()->after('archivo_path');
        });
    }

    public function down(): void
    {
        Schema::table('contratos_servidumbre', function (Blueprint $table) {
            $table->dropColumn(['archivo_path', 'archivo_nombre']);
        });
    }
};
