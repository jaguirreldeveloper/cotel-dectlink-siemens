<?php

namespace Tests\Unit;

use App\Support\CoordinateImportService;
use PHPUnit\Framework\TestCase;
use ReflectionMethod;

/** Parser y validación del CSV de coordenadas. */
class CoordinateImportServiceTest extends TestCase
{
    public function test_parsea_csv_con_coma_y_punto_decimal(): void
    {
        $metodo = new ReflectionMethod(CoordinateImportService::class, 'parsear');
        $filas = $metodo->invoke(
            new CoordinateImportService,
            "id;latitud;longitud;precision_gps\n5;-16,526944;-68,156389;CENTROIDE_ZONA"
        );

        $this->assertSame([[
            'id' => '5',
            'latitud' => '-16,526944',
            'longitud' => '-68,156389',
            'precision_gps' => 'CENTROIDE_ZONA',
        ]], $filas);
    }

    public function test_rechaza_tipo_desconocido(): void
    {
        $servicio = new CoordinateImportService;

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('El tipo debe ser');
        $servicio->preview('otro', "id,latitud,longitud\n1,-16.5,-68.2");
    }
}
