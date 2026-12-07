<?php

use App\Http\Controllers\Api\AccessRequestController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\ArmariosController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CellsController;
use App\Http\Controllers\Api\CentralesController;
use App\Http\Controllers\Api\CuadrillasController;
use App\Http\Controllers\Api\DatabaseController;
use App\Http\Controllers\Api\EventsController;
use App\Http\Controllers\Api\GeorreferenciacionController;
use App\Http\Controllers\Api\GitController;
use App\Http\Controllers\Api\LogsController;
use App\Http\Controllers\Api\MaterialesController;
use App\Http\Controllers\Api\OperadoresController;
use App\Http\Controllers\Api\PadronCargasController;
use App\Http\Controllers\Api\PortalController;
use App\Http\Controllers\Api\ReportsController;
use App\Http\Controllers\Api\ServidumbresController;
use App\Http\Controllers\Api\SheltersController;
use App\Http\Controllers\Api\SubcentralesController;
use App\Http\Controllers\Api\SubscribersController;
use App\Http\Controllers\Api\WorkOrdersController;
use App\Http\Controllers\Api\ZonasController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API COTEL DECTlink (paths idénticos al backend Express original)
|--------------------------------------------------------------------------
| server.ts (Express) → este archivo. Los payloads son de paridad exacta:
| el frontend React no requiere cambios.
|
| Seguridad: el login está limitado a 6 intentos/minuto. Todas las lecturas
| exigen sesión de operador (`operator`); las escrituras siguen protegidas
| por rol (RBAC).
*/

// Autenticación de Operadores
// Rate limiting: login (6/min), logout (10/min)
Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:6,1');
Route::post('auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
Route::post('auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');
Route::post('auth/access-requests', [AccessRequestController::class, 'store'])->middleware('throttle:5,1');
Route::get('auth/me', [AuthController::class, 'me']);
Route::post('auth/logout', [AuthController::class, 'logout'])->middleware('throttle:auth');

// Tiempo real (SSE): `EventSource` no admite cabeceras, así que el token viaja
// como query param (?token=...). El controlador valida ese token o las
// cabeceras habituales y responde 401 si no hay sesión válida.
Route::get('events', [EventsController::class, 'stream']);

// Portal del usuario final: token propio, sin sesión de operador y con scope
// de fila por abonado_nro resuelto en servidor.
Route::prefix('portal')->middleware('throttle:20,1')->group(function (): void {
    Route::get('mi-linea', [PortalController::class, 'miLinea']);
    Route::get('mis-ots', [PortalController::class, 'misOts']);
});

// ===========================================================================
// LECTURAS AUTENTICADAS
// El middleware `operator` acepta el token de sesión o, para CLI, el
// x-admin-token de servidor. Sin credenciales válidas responde 401.
// ===========================================================================
Route::middleware('operator')->group(function (): void {
    // Gestión de Operadores y Matriz de Roles (lectura)
    Route::get('operadores/permissions', [OperadoresController::class, 'permissions']);
    Route::get('operadores', [OperadoresController::class, 'index']);
    Route::get('access-requests', [AccessRequestController::class, 'index'])->middleware('permission:users.manage');
    Route::patch('access-requests/{solicitud}', [AccessRequestController::class, 'update'])->middleware('permission:users.manage');

    // Padrón y celdas
    Route::get('subscribers', [SubscribersController::class, 'index']);
    Route::get('zonas', [ZonasController::class, 'index']);
    // Escala (100.000 líneas): paginación y agregados resueltos en SQL.
    Route::get('subscribers/page', [SubscribersController::class, 'page']);
    Route::get('subscribers/summary', [SubscribersController::class, 'summary']);
    Route::get('cells', [CellsController::class, 'index']);
    Route::get('georreferenciacion/status', [GeorreferenciacionController::class, 'status']);
    Route::get('cells/{id}/bitacora', [CellsController::class, 'bitacora']);
    Route::get('cells/{id}/historial-estados', [CellsController::class, 'historialEstados']);
    Route::get('cells/{id}/pdf', [CellsController::class, 'pdfFicha'])->middleware('permission:cells.view');

    // Órdenes de trabajo, cuadrillas y materiales
    Route::get('work-orders', [WorkOrdersController::class, 'index']);
    Route::get('cuadrillas', [CuadrillasController::class, 'index']);
    Route::get('materiales', [MaterialesController::class, 'index']);

    // Bitácora
    Route::get('logs', [LogsController::class, 'index']);

    // Reportes PDF
    Route::get('reports/celdas/pdf', [ReportsController::class, 'celdasPdf'])->middleware('permission:reports.view');
    Route::get('reports/abonados/pdf', [ReportsController::class, 'abonadosPdf'])->middleware('permission:reports.view');
    Route::get('reports/auditoria/pdf', [ReportsController::class, 'auditoriaPdf'])->middleware('permission:reports.view');
    Route::get('reports/servidumbres/pdf', [ReportsController::class, 'servidumbresPdf'])->middleware('permission:reports.view');

    Route::get('servidumbres', [ServidumbresController::class, 'index'])->middleware('permission:servitudes.view');
    Route::get('servidumbres/resumen', [ServidumbresController::class, 'resumen'])->middleware('permission:servitudes.view');
    Route::get('servidumbres/tipo-cambio/vigente', [ServidumbresController::class, 'tipoCambioVigente'])->middleware('permission:servitudes.view');
    Route::post('servidumbres/tipo-cambio', [ServidumbresController::class, 'storeTipoCambio'])->middleware('permission:servitudes.manage');
    Route::post('servidumbres', [ServidumbresController::class, 'store'])->middleware('permission:servitudes.manage');
    Route::patch('servidumbres/{contrato}', [ServidumbresController::class, 'update'])->middleware('permission:servitudes.manage');
    Route::post('servidumbres/{contrato}/generar-cronograma', [ServidumbresController::class, 'generarCronograma'])->middleware('permission:servitudes.manage');
    Route::post('servidumbres/{contrato}/aplicar-reajuste', [ServidumbresController::class, 'aplicarReajuste'])->middleware('permission:servitudes.manage');
    Route::post('servidumbres/{contrato}/archivo', [ServidumbresController::class, 'uploadArchivo'])->middleware('permission:servitudes.manage');
    Route::get('servidumbres/{contrato}/archivo', [ServidumbresController::class, 'downloadArchivo'])->middleware('permission:servitudes.view');
    Route::get('servidumbres/{contrato}/pagos', [ServidumbresController::class, 'pagos'])->middleware('permission:servitudes.view');
    Route::post('servidumbres/{contrato}/pagos', [ServidumbresController::class, 'storePago'])->middleware('permission:servitudes.payments');
    Route::patch('servidumbres/{contrato}/pagos/{pago}', [ServidumbresController::class, 'updatePago'])->middleware('permission:servitudes.payments');

    // Metadatos de base de datos
    Route::get('database/status', [DatabaseController::class, 'status']);
    Route::get('database/schema', [DatabaseController::class, 'schema']);
    Route::get('database/connection-info', [DatabaseController::class, 'connectionInfo']);
    Route::get('database/export-sql', [DatabaseController::class, 'exportSql']);
    Route::get('database/tables/{table}/data', [DatabaseController::class, 'tableData']);

    // Estado Git (stub no administrativo: solo informa que no está disponible)
    Route::get('git/status', [GitController::class, 'status']);

    // Catálogos de infraestructura
    Route::get('centrales', [CentralesController::class, 'index']);
    Route::get('subcentrales', [SubcentralesController::class, 'index']);
    Route::get('shelters', [SheltersController::class, 'index']);
    Route::get('armarios', [ArmariosController::class, 'index']);
});

// ===========================================================================
// ESCRITURAS Y HERRAMIENTAS ADMINISTRATIVAS — RBAC
// El header x-admin-token (token de servidor) conserva acceso total para CLI.
// ===========================================================================

// Calibración GPS y estados de servicio: Jefatura / Administración Operativa / Ingeniería.
// Rate limiting: 10 solicitudes/minuto para cambios de estado y coordenadas
Route::middleware(['role:superadmin,admin,supervisor', 'throttle:padron-write'])->group(function (): void {
    Route::patch('subscribers/{nro}/status', [SubscribersController::class, 'updateStatus'])
        ->middleware('permission:subscribers.status');
    Route::patch('subscribers/{nro}/coordinates', [SubscribersController::class, 'updateCoordinates'])
        ->middleware('permission:subscribers.gps');
});

// Carga masiva de coordenadas y regeneración de estimadas: administración.
Route::middleware(['role:superadmin,admin', 'throttle:padron-write'])->group(function (): void {
    Route::post('georreferenciacion/preview', [GeorreferenciacionController::class, 'preview'])
        ->middleware('permission:subscribers.gps');
    Route::post('georreferenciacion/apply', [GeorreferenciacionController::class, 'apply'])
        ->middleware('permission:subscribers.gps');
    Route::post('georreferenciacion/recalcular', [GeorreferenciacionController::class, 'recalcular'])
        ->middleware('permission:subscribers.gps');
});

// Despacho de cuadrillas, órdenes de trabajo y materiales: Jefatura / Administración Operativa / Ingeniería / Despacho.
// Rate limiting: 20 solicitudes/minuto para OTs, 30 para recursos
Route::middleware(['role:superadmin,admin,supervisor,despachador', 'throttle:work-orders-write'])->group(function (): void {
    Route::post('work-orders', [WorkOrdersController::class, 'store']);
    Route::patch('work-orders/{id}', [WorkOrdersController::class, 'update']);
    Route::delete('work-orders/{id}', [WorkOrdersController::class, 'destroy']);
});

Route::middleware(['role:superadmin,admin,supervisor,despachador', 'throttle:resources-write'])->group(function (): void {
    Route::post('cuadrillas', [CuadrillasController::class, 'store']);
    Route::patch('cuadrillas/{id}', [CuadrillasController::class, 'update']);
    Route::delete('cuadrillas/{id}', [CuadrillasController::class, 'destroy']);

    Route::post('materiales', [MaterialesController::class, 'store']);
    Route::patch('materiales/{id}', [MaterialesController::class, 'update']);
    Route::delete('materiales/{id}', [MaterialesController::class, 'destroy']);
});

// Gestión de usuarios, consola SQL, conexión y Git: exclusivo de SUPERADMIN.
// Rate limiting: 8/min para operadores, 5/min para consultas SQL
Route::middleware(['role:superadmin', 'throttle:operadores-write'])->group(function (): void {
    Route::post('operadores', [OperadoresController::class, 'store'])->middleware('permission:users.manage');
    Route::patch('operadores/{id}', [OperadoresController::class, 'update'])->middleware('permission:users.manage');
    Route::delete('operadores/{id}', [OperadoresController::class, 'destroy'])->middleware('permission:users.manage');
});

Route::middleware(['role:superadmin', 'throttle:database-query'])->group(function (): void {
    Route::post('database/query', [DatabaseController::class, 'query'])->middleware('permission:database.sql_console');
    Route::post('database/test-connection', [DatabaseController::class, 'testConnection']);
    Route::post('database/apply-connection', [DatabaseController::class, 'applyConnection']);

    Route::post('git/init', [GitController::class, 'init']);
    Route::post('git/remote', [GitController::class, 'remote']);
});

// ===========================================================================
// INFRAESTRUCTURA JERÁRQUICA (centrales → subcentrales → shelters → armarios)
// Escritura SUPERADMIN/ADMIN (crear/editar/desactivar) y borrado físico
// exclusivo de SUPERADMIN. Celdas ← asignar subcentral: ADMIN+.
// Rate limiting: 15 solicitudes/minuto para operaciones de infraestructura
// ===========================================================================
Route::middleware(['role:superadmin,admin', 'throttle:infraestructura-write'])->group(function (): void {
    Route::post('centrales', [CentralesController::class, 'store']);
    Route::patch('centrales/{central}', [CentralesController::class, 'update']);
    Route::post('centrales/{central}/deactivate', [CentralesController::class, 'deactivate']);

    Route::post('subcentrales', [SubcentralesController::class, 'store']);
    Route::patch('subcentrales/{subcentral}', [SubcentralesController::class, 'update']);
    Route::post('subcentrales/{subcentral}/deactivate', [SubcentralesController::class, 'deactivate']);

    Route::post('shelters', [SheltersController::class, 'store']);
    Route::patch('shelters/{shelter}', [SheltersController::class, 'update']);
    Route::post('shelters/{shelter}/deactivate', [SheltersController::class, 'deactivate']);

    Route::post('armarios', [ArmariosController::class, 'store']);
    Route::patch('armarios/{armario}', [ArmariosController::class, 'update']);
    Route::post('armarios/{armario}/deactivate', [ArmariosController::class, 'deactivate']);

    // Asignación de la subcentral de servicio de una celda (RFP)
    Route::patch('cells/{id}/subcentral', [CellsController::class, 'asignarSubcentral']);
    Route::patch('cells/{id}/estado', [CellsController::class, 'cambiarEstado'])->middleware('permission:cells.edit');

    // CRUD de celdas (RFP): crear y editar (ADMIN+)
    Route::post('cells', [CellsController::class, 'store'])->middleware('permission:cells.create');
    Route::patch('cells/{id}', [CellsController::class, 'update'])->middleware('permission:cells.edit');
});

// Borrado físico de infraestructura: exclusivo de SUPERADMIN (jamás ADMIN).
Route::middleware('role:superadmin')->group(function (): void {
    Route::delete('centrales/{central}', [CentralesController::class, 'destroy']);
    Route::delete('subcentrales/{subcentral}', [SubcentralesController::class, 'destroy']);
    Route::delete('shelters/{shelter}', [SheltersController::class, 'destroy']);
    Route::delete('armarios/{armario}', [ArmariosController::class, 'destroy']);
    Route::post('cells/lote/preview', [CellsController::class, 'lotePreview'])->middleware('permission:cells.create');
    Route::post('cells/lote', [CellsController::class, 'loteStore'])->middleware('permission:cells.create');
    Route::delete('cells/{id}', [CellsController::class, 'destroy'])->middleware('permission:cells.delete');
});

// ===========================================================================
// ENDPOINTS ADMINISTRATIVOS PARA CLI
// Acceso exclusivo mediante x-admin-token (token de servidor)
// ===========================================================================
Route::middleware('x-admin-token')->prefix('admin')->group(function (): void {
    Route::post('execute-command', [AdminController::class, 'executeCommand']);
    Route::get('connection-info', [AdminController::class, 'connectionInfo']);
});

// ===========================================================================
// CARGA DEL PADRÓN POR LOTE (dry-run + aplicación)
// Lectura de lotes (index/show): SUPERADMIN/ADMIN, sin rate limit — son
// consultas baratas y el límite por IP bloqueaba a varios operadores detrás
// de la misma NAT al listar lotes.
// Escritura (subida, anulación): 10/min por IP. Sigue siendo una operación
// pesada, pero un flujo legítimo (cargar → aplicar → recargar → anular)
// superaba el límite anterior de 3/min.
// ===========================================================================
Route::middleware('role:superadmin,admin')->group(function (): void {
    Route::get('padron/cargas', [PadronCargasController::class, 'index']);
    Route::get('padron/cargas/{id}', [PadronCargasController::class, 'show']);
});

Route::middleware(['role:superadmin,admin', 'throttle:padron-cargas'])->group(function (): void {
    Route::post('padron/cargas', [PadronCargasController::class, 'store']);
    Route::post('padron/cargas/{id}/anular', [PadronCargasController::class, 'anular']);
});

// Aplicar el lote: exclusivo de SUPERADMIN.
Route::middleware(['role:superadmin', 'throttle:padron-cargas'])->group(function (): void {
    Route::post('padron/cargas/{id}/apply', [PadronCargasController::class, 'apply'])->middleware('permission:padron.apply');
});
