# Changelog

Todos los cambios notables de este proyecto se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

## [0.7.3] - 2026-12-08

### Fixed

- **Frontend**: limpieza de lint hasta 0 warnings (hooks/react-refresh, separación de rutas/tipos y tipado de `env.d.ts`).


## [0.7.2] - 2026-12-08

### Changed

- **Servidumbre**: reajuste/cambio de monto propaga el nuevo valor solo a cuotas `PENDIENTE` con fecha programada futura (no modifica `PAGADO` ni `ATRASADO`).

### Fixed

- **Frontend**: limpieza segura de warnings de lint (código muerto/`prefer-const`) y mensaje visible ante error de geolocalización en GIS.


## [0.7.1] - 2026-12-08

### Fixed

- **Servidumbre pagos**: la API expone método de pago, referencia/banco/beneficiario y campos de pago con poder (antes se guardaban pero no se devolvían).
- **Servidumbre adjunto/PDF**: corrige descarga de archivo (imports faltantes) y reporte PDF de servidumbres (uso correcto de `CotelPdfService`/imports); total mensual vigente calculado en BOB referencial.
- **Frontend**: corrige errores de lint (`no-empty`) y agrega fallback `database.schema_view` para SUPERADMIN; actualiza test de `roleDashboards`.


## [0.7.0] - 2026-12-07

### Added

- **Servidumbre USD/BOB**: contratos y pagos en USD con tipo de cambio (compra/venta, referencia=venta), snapshot de TC y equivalente en BOB para auditoría.
- **Tipo de cambio automático**: comando `servidumbre:sync-tipo-cambio` (diario 08:00) con URL configurable (`TIPO_CAMBIO_URL`, default BCB).
- **Propietarios múltiples**: cotitulares/representantes por contrato (tabla hija), rol principal y sincronización con propietario principal.
- **Forma de pago**: forma pactada en contrato y método real en pagos (efectivo/depósito bancario/cheque/transferencia/otro) con referencia/banco/beneficiario y soporte de pago con poder de representación.
- **Cronograma automático (híbrido)**: auto-generación al guardar contrato VIGENTE/POR_VENCER, respeto de `dia_pago`, sincronización de `proximo_pago/ultimo_pago`, y generación rodante de cuotas faltantes (horizonte 12 meses) en comando diario.
- **UX modal servidumbre**: indicador de avance de registro y reorganización en stepper por secciones (propietario/predio, condiciones económicas, cotitulares, pagos y cierre).

### Fixed

- **Celdas/Servidumbre**: render del modal de servidumbre en la vista de Celdas RFP (acción "Servidumbre / contrato").


## [0.6.0] - 2026-12-07

### Added

- **Servidumbre/Contratos (MVP)**: módulo por celda con propietario, vigencia, monto/modalidad (mensual/trimestral/semestral/anual/global), estado, garantía, datos bancarios y referencia de documento.
- **Pagos de servidumbre**: cronograma/obligaciones (pendiente/pagado/atrasado), comprobante, generación de cronograma y resumen de vencimientos (30/60/90 días).
- **Alertas y reportes**: tarjeta de servidumbre en Overview, reporte PDF de servidumbres y tabla de contratos en el módulo Reportes.
- **Adjuntos**: carga/descarga de archivo de contrato (PDF/JPG/PNG).
- **Automatización**: comando `servidumbre:actualizar-estados` (diario) para marcar pagos atrasados, contratos por vencer/vencidos y aplicar reajustes automáticos (FIJO/IPC).
- **Auth**: expiración de sesión por inactividad/tiempo absoluto con aviso previo y opción de mantener sesión activa.
- **Tema**: selector Sistema/Claro/Oscuro persistido (`cotel_theme`) con aplicación temprana (sin flash) en vistas públicas y privadas.

### Fixed

- **Servidumbre**: búsqueda de contratos compatible SQLite/PostgreSQL (`LOWER/LIKE`) y registro de `ultimo_reajuste_at` en reajuste manual.
- **UI**: ajustes de modo claro en acceso/restablecer clave y superficies/tablas.
- **Textos**: corrección de acentuación/codificación en pantallas de acceso/usuarios y mensaje backend.

## [0.5.0] - 2026-12-07

### Added

- **Acceso/Landing**: landing pública en `/` y pantalla de acceso en `/acceso` (split-screen) con redirección `next` para rutas protegidas.
- **Auth fase 2**: solicitudes de acceso (`POST /api/auth/access-requests`, gestión admin) y restablecimiento de contraseña por token (`forgot-password` / `reset-password`, `/restablecer-clave`).
- **PDF**: base institucional COTEL con `spatie/laravel-pdf` (Browsershot/Chromium), ficha PDF de celda RFP y exportación PDF de reportes (Celdas, Abonados, Auditoría).

### Fixed

- **Reportes impresión web**: evita solape de encabezado repetido; mantiene `thead` repetido y `@page` landscape.
- **DB Explorer**: visibilidad por permiso `database.schema_view`; consola SQL/presets solo con `database.sql_console`.
- **Dev**: limpieza de Service Worker/cachés `cotel-*` en desarrollo y ajuste de config Vite.

## [0.4.0] - 2026-12-03

### Added

- **Reportes**: nuevo módulo `Reportes` (grupo propio en menú) con permiso `reports.view` (SUPERADMIN, ADMIN, GERENTE_AREA), catálogo MVP (Celdas RFP filtrado, Abonados filtrado, Auditoría), vista previa e impresión/PDF reutilizando `PrintReport` y formato Bolivia UTC-4.

## [0.3.21] - 2026-12-02

### Fixed

- **Impresión/tablas**: revierte la barra fija desalineada de encabezados de columna; restaura `thead` real con `table-header-group`, aumenta `@page` margin-top a 34mm y limita `.print-run-header` a `max-height: 20mm` para que los encabezados de columna sean visibles en todas las páginas.

## [0.3.20] - 2026-12-02

### Fixed

- **Impresión/tablas**: agrega barra fija de encabezados de columna en el margen de impresión (`print-run-table-head`) para Celdas y reporte ATT consolidado, evitando que queden ocultos por el header repetido; ajusta `@page` margin-top a 32mm.

## [0.3.19] - 2026-12-02

### Fixed

- **Impresión/tablas**: aumenta `@page` margin-top a 30mm y asegura fondo blanco en `thead th` para que los encabezados de columnas se repitan visibles en cada página sin quedar ocultos por el header fijo.

## [0.3.18] - 2026-12-02

### Changed

- **Impresión/reportes**: se compacta el encabezado repetido y se ajusta `@page` margin-top (32mm→26mm) para evitar que el contenido del reporte baje en exceso; reduce riesgo de solapamiento con filas en páginas siguientes.

## [0.3.17] - 2026-12-02

### Changed

- **Impresión/reportes**: encabezados y pies se repiten en todas las páginas mediante contenedores fijos de impresión (`print-run-header/footer`) con margen `@page` reservado; paginación `Página X de Y` se mantiene en margen inferior.

## [0.3.16] - 2026-12-02

### Changed

- **Impresión/pie de página**: se simplifica el pie de reportes para evitar redundancia con el encabezado; ahora muestra `COTEL DECTlink · Uso interno · Generado por {usuario}` (el timestamp UTC-4 ya figura en el encabezado).

## [0.3.15] - 2026-12-02

### Changed

- **Impresión/reportes**: encabezados y pies estandarizados en Celdas (vista/ficha), Usuarios (ficha) y Fichas Técnicas Oficiales; timestamp de generación con `America/La_Paz (UTC-4)`, usuario y nota de zona horaria.
- **Impresión/paginación**: CSS `@page` con numeración best-effort “Página X de Y” (motores compatibles), repetición de `thead` y reglas `print-avoid-break` para reducir cortes incómodos en tablas largas.

## [0.3.14] - 2026-12-02

### Fixed

- **Tests/datetime**: alinea expectativas de `formatDateTime` con el formato institucional que incluye día de semana corto (`mar, 10 nov 2026, ...`).

## [0.3.13] - 2026-12-02

### Fixed

- **Impresión**: se oculta el shell de la app (header/sidebar/footer/modales) y se normaliza el layout en `@media print` para evitar solapamiento del encabezado de navegación sobre reportes/fichas; aplica a todas las impresiones (Celdas, Usuarios, Fichas Técnicas Oficiales).

## [0.3.12] - 2026-12-02

### Added

- **Celdas (RFP)**: botón `Imprimir` en Indicadores/Registros/Listado general/Detalle técnico; imprime vista actual con encabezado COTEL, fecha, filtros aplicados, total y tabla completa filtrada (o KPIs/distribución en Indicadores); mantiene impresión de ficha individual por celda.

## [0.3.11] - 2026-12-02

### Changed

- **Fechas y auditoría**: timestamps de historial/registros incluyen día de semana corto en Bolivia (`mié, 11 nov 2026, 11:30 (UTC-4)`); `APP_TIME_ZONE_NOTE` y pruebas actualizadas.
- **Historial de cambios de celdas**: muestra nombre del operador como dato principal y correo como secundario muted; backend bitácora expone `operadorNombre`/`operadorEmail` y mantiene `operador` por compatibilidad; UI etiqueta explícitamente `Operador:` y `Correo:`; acciones como `Creación/Modificación/Desactivación/Eliminación de registro`; fecha etiquetada con `Fecha:`.

## [0.3.10] - 2026-12-01

### Changed

- **Celdas (RFP)**: se separa el antiguo `Resumen` en dos vistas propias del menú **Celdas (RFP)** en `frontend/src/widgets/AppSidebar.tsx` y rutas en `frontend/src/routes/index.tsx`: `Indicadores` (`celdas-indicadores`, `/celdas/indicadores`; solo KPIs + distribución + accesos rápidos, sin tabla) y `Registros` (`celdas-registros`, `/celdas/registros`; solo tabla, reutilizando el listado existente sin duplicar lógica; filtros, ordenación, paginación, acciones, historial e impresión preservados). **Listado general** y **Detalle técnico** sin cambios; `/celdas/resumen` compatible → `/celdas/indicadores`; permisos `cells.view`; `celdas-crud` legacy → `indicadores`.
- **Fechas y auditoría**: formato consistente `dd mmm aaaa, HH:mm (UTC-4)` en historial de cambios, registros, bitácoras, último acceso y órdenes de trabajo; zona horaria explícita Bolivia `America/La_Paz`; backend conserva UTC/ISO 8601; utilidad compartida `frontend/src/shared/utils/datetime.ts`; nota en historial; timestamps sin zona se interpretan como UTC; fechas calendario no se desplazan; `formatCalendarDate` para fechas sin hora; órdenes sin `slice/replace` UTC.
- **Sidebar**: control de colapso unificado en el chevron del sidebar; eliminado el botón duplicado del header global (props `onToggleSidebar`/`sidebarCollapsed` retiradas de `UnifiedHeader`).
- **Sidebar**: botón de colapso muestra tooltip nativo (`title`) «Colapsar barra lateral» / «Expandir barra lateral» al pasar el mouse; «Módulos» centrado en la cabecera del sidebar.
- **Tablas**: eliminado `onClick` en fila + `cursor-pointer`; acciones explícitas (`Ver`, `Editar`, `Imprimir`, menú); Celdas `Ver` abre ficha, `Editar` abre edición.
- **Affordance clicable**: `cursor-pointer` explícito en acciones de fila/botones/menús y `@layer base` global para toda acción interactiva (`button`, `role=button`, `role=menuitem`, no deshabilitados) con `cursor-not-allowed` en deshabilitados; Tailwind v4; `frontend/src/index.css`, `CeldaActions`, `OperadorActions`, `DataTable`.
- **Celdas**: búsqueda prominente en fila propia + filtros en segunda fila; búsqueda ampliada a `codigoDpi`, `numeroMedidor`, `observaciones`, `bandaFrecuencia`, `descripcion`, `numeroCelda`, `motivoEstado`, `estado`, `estadoEnergia`, rangos, subcentral/municipio/zona/dirección sobre `celdas` cargadas; regresión E2E; `CeldasCrudView`.
- **Celdas**: notificaciones transitorias tipo toast (sin dependencias nuevas) para cambios lógicos en lugar del cuadro de texto inline; duración por acción (crear 4000 ms, editar 4000 ms, cambiar estado 5000 ms, baja/retiro lógico 5500 ms, asignar subcentral 3500 ms, lote 6000 ms, error 8000 ms con cierre manual); apilado abajo-derecha con superficie sólida `bg-slate-900/95` + `backdrop-blur` y acento por variante para máxima legibilidad; `frontend/src/shared/ui/Toast.tsx`. La eliminación física de celda queda sin cambios.

### Fixed

- **Celdas**: edición/alta persiste `estado_energia`, `codigo_dpi`, `numero_medidor`, `resistencia_tierra_ohm`, `corriente_flotante_a`, `corriente_carga_a`, `observaciones`, `motivo_estado`; `update` valida `estado_energia`, `PATCH` mantiene transición/reactivación, y lote no emite `ENCENDIDA` salvo `EN_SERVICIO`; regresión `CellFormPersistenceTest`.

### Added

- **Sidebar**: flyout flotante en modo colapsado (desktop); cada grupo muestra un panel (`role="menu"`) con su nombre y tabs; hover/foco/click; `Esc`, click fuera, scroll/resize, `mouseleave`; `position: fixed` (evita clipping de `overflow-y-auto`); se cierra al expandir.
- **Sidebar**: persistencia de grupos abiertos/cerrados en `localStorage` (`sidebar-open-groups`).
- **Sidebar**: búsqueda rápida de módulos por nombre de grupo/tab + atajo `Ctrl/Cmd+K` (expande si colapsado); móvil y desktop.
- **Sidebar**: badges dinámicos por tab vía `dynamicBadges?: Partial<Record<AppTabId, number>>`.

## [0.3.9] - 2026-11-30

### Added

- Navegación y centrado del mapa GIS: toggle **«Auto-encuadrar al filtrar»**, botón **«Mi ubicación»** con geolocalización (marcador temporal + manejo de error), centrado en **«Centroide de visibles»**, **«Más cercano»** y **«Más lejano»**, caja de **búsqueda con autocompletado** (máx. 8 coincidencias) que vuela al marcador e abre su inspector, y **atajos de teclado** (`+`/`-` zoom, flechas pan, `Esc` limpiar selección, `F` encuadre, `M` medir, `L` leyenda).
- Vista del mapa GIS sincronizada con **URL** (`?lat&lng&z&base`) y **memoria** (`localStorage`, `gis-last-view`).

### Changed

- El mapa de Cobertura GIS muestra **solo celdas con usuarios asignados** y descarta las celdas marcadas `CELDA INEXISTENTE …`; el banner se movió a la pestaña **«GIS · Info y exportación»** (`/gis-info`).

## [0.3.6] - 2026-11-30

### Changed

- GIS y Mapas se separa en dos vistas: **Cobertura GIS** queda con el mapa limpio (barra flotante mínima, leyenda plegable e inspector contextual) y **Panel de Análisis** (`/gis-analisis`) concentra búsqueda, filtros, densidad, ranking de ocupación y exportación.
- Los filtros se comparten entre ambas vistas mediante `GisFiltersContext`; el botón «Ver en el mapa» conserva la selección y «Abrir análisis» vuelve al panel.

## [0.3.5] - 2026-11-30

### Added

- Capa de **densidad y capacidad por celda** en Cobertura GIS: círculos agregados por RFP con tamaño según número de abonados y color según ocupación (`abonados / capacidad_prevista`): verde <70 %, ámbar 70–100 %, rojo >100 %.
- Filtro **«Solo sobrecapacidad»** y ranking lateral de ocupación por celda (RFP Mercedario detectado con 131/120 = 109 %).
- `capacidadAbonadosPrevista` propagada al modelo de celda del mapa; aviso explícito de que el agregado no implica precisión en las posiciones individuales.

## [0.3.4] - 2026-11-30

### Added

- Herramientas avanzadas en **Cobertura GIS**: selector de mapa base (OSM / satélite Esri / topográfico), filtro por precisión (reales / estimadas / fuera de cobertura), herramienta de medición clic-clic, pantalla completa, panel lateral plegable y exportación GeoJSON/KML del subconjunto filtrado.
- Marcadores de abonados distinguen visualmente coordenada real (rellena) de estimada (hueca/discontinua) y resaltan los que quedan fuera del radio de su celda; leyenda actualizada.
- Test E2E de las herramientas GIS.

## [0.3.3] - 2026-11-30

### Added

- Módulo **Georreferenciación** en GIS y Mapas: carga de coordenadas reales por CSV para celdas y abonados, con previsualización (actual/sin cambios/rechazado) y aplicación transaccional.
- Endpoints `/api/georreferenciacion/{status,preview,apply,recalcular}` y servicio `CoordinateImportService`.
- Botón «Recalcular estimadas» que respeta coordenadas calibradas (`CALIBRADO_MAPA`, `GPS_CAMPO_ALTA`, `GEOCODIFICADO`).
- Reflejo automático en padrón, detalle y mapas tras aplicar (recarga de caché y datos).
- Tests de endpoints y del parser CSV; test E2E del módulo.

### Fixed

- `UpdateSubscriberCoordinates` ahora persiste `precision_gps` validando el enum y mapeando el alias `GPS_DISPOSITIVO` → `GPS_CAMPO_ALTA`.

## [0.3.2] - 2026-11-30

### Fixed

- KML para Google Earth: caracteres de control `0x1F` en dos titulares importados del Excel causaban `not well-formed (invalid token)`. Se saneó el CSV versionado, PostgreSQL y el exportador (nuevo `escapeXmlText`).
- KML corregido disponible en el Desktop (`cotel_dectlink_google_earth_2026-11-30-corregido.kml`), validado con parser XML (1104 placemarks).

### Added

- Test unitario del saneador XML (5 tests frontend).
- Migración idempotente `sanitizar_caracteres_control_clientes` (espejo Supabase).

## [0.3.1] - 2026-11-27

### Added

- Padrón definitivo: 522 líneas reales exportadas de `CELDAS DECT LINK.xls`, versionadas en `backend/database/data/padron_celdas_dect_link.csv` y cargadas con `PadronRealSeeder` (reemplaza el demo de 20 líneas).
- Georreferenciación estimada y trazable del padrón: columna `precision_gps`, catálogo de centroides de zona en backend, motor determinista acotado por `radio_cobertura_km` y comando `padron:georeferenciar` (solo rellena nulas; `--force` recalcula estimadas). Las 522 líneas reales quedaron ubicadas (192 por zona, 330 por celda, 0 fuera de cobertura).
- La API expone `precisionGps` y la UI distingue coordenadas estimadas de calibradas.

### Changed

- `codigo` de celda queda canónico: `RFP-ELA-NNN` / `RFP-LP-NNN`, con validación en API, factoría, seeders y `CHECK` estricto en PostgreSQL.
- Paridad total de la suite en PostgreSQL (190/190): las migraciones ya no siembran celdas/zonas/cuadrillas/materiales, `E2eSeeder` corre bajo `APP_ENV=testing`, las aserciones de fecha comparan instantes y los IDs de OT se validan como UUID antes de consultar.
- Auditoría de celdas a nivel de BD: trigger `AFTER INSERT/UPDATE/DELETE` que escribe `infraestructura_bitacora` (con operador de sesión), retirando la escritura manual de la app; en SQLite la bitácora la sigue escribiendo la aplicación.
- Trigger `BEFORE INSERT/UPDATE` que rechaza rangos de numeración solapados entre celdas también por SQL directo. `CeldasHistoricasSeeder` es ahora realmente idempotente.
- Versión SemVer 0.3.1 sincronizada entre paquetes, OpenAPI y cachés del service worker.

## [0.3.0] - 2026-11-27

### Added

- CHECKs de catálogo en `celdas` para `tecnologia`, `rfp_modelo`, `banda_frecuencia` y `departamento`, con validación `Rule::in` equivalente en la API.
- Sugerencias de motivo de cambio de estado en la UI (`APAGADO`, `RETIRADO`, `S/RECTIFICADOR`, `NO HAY ING.`, `LISTADO_REAL`, `REFERENCIA`), sin convertir el campo en obligatorio.

### Changed

- `descripcion` de celdas reales ya no duplica el nombre: queda como `Celda real · DPI {codigo}`.
- Motivos heredados del CSV se codifican como `LISTADO_REAL` y `REFERENCIA`; `activo` se documenta como flag administrativo independiente de `estado`.
- Versión SemVer 0.3.0 sincronizada entre paquetes, OpenAPI y cachés del service worker.

## [0.2.0] - 2026-11-27

### Added

- Trazabilidad de celdas: columna `updated_at` con trigger en PostgreSQL, `updatedAt` en la API y columna «Últ. modificación» en el detalle técnico.
- CHECKs de integridad en `celdas`: coordenadas, capacidades, datos eléctricos, `numero_celda`, formato de código y coherencia `EN_SERVICIO ⇒ ENCENDIDA`.
- Validación de `rangos_numeracion`: forma del JSON y prevención de solapes entre celdas en alta/edición (la UI ya enviaba el campo y el backend lo ignoraba).
- Suite PostgreSQL local con BD descartable `cotel_dectlink_test` y tests de trigger/CHECK.

### Changed

- `fecha_estado` solo se actualiza cuando cambia el `estado` (antes se movía al editar cualquier campo).
- Índices nuevos para los filtros del panel y el historial de bitácora.
- Versión SemVer 0.2.0 sincronizada entre paquetes, OpenAPI y cachés del service worker.

### Fixed

- Migración `2026_11_12_add_performance_indexes`: columna inexistente y sentencias de solo comentario que impedían `migrate:fresh` en PostgreSQL.

## [0.1.1] - 2026-11-26

### Fixed

- `Modal` compartido: el efecto de foco ya no se re-ejecuta en cada render del caller, de modo que se puede escribir letra por letra en los campos del modal de edición de celdas (y de cualquier otro modal con inputs).

### Added

- `Celdas (RFP)` pasa a ser un grupo del sidebar con 4 vistas/rutas: Resumen (`/celdas/resumen`), Listado general (`/celdas/general`), Detalle técnico (`/celdas/tecnica`) y Generación por lote (`/celdas/lote`). Filtros y paginación se conservan entre ambas listas mediante `CeldasFiltersProvider`.
- Dos vistas en el panel de Celdas — **General** (6 columnas esenciales) y **Específica/Técnica** (~19 columnas con Dirección, DPI, medidor, tierras, corrientes, rangos y observaciones) — sobre la misma fuente, filtros y paginación compartidos. Se eliminó la columna duplicada `RFP #` y se unificó `Abonados` como `Usuarios`.
- 8 estados de ciclo de vida (`PLANEADA`, `INSTALADA`, `EN_SERVICIO`, `SUSPENDIDA`, `FUERA_DE_SERVICIO`, `EN_MANTENIMIENTO`, `BAJA`, `RETIRADA`) y estado eléctrico independiente (`ENCENDIDA`, `APAGADA`, `SIN_ENERGIA`).
- Modal de crear/editar celda rediseñado (`max-w-4xl`, 3 columnas) con todos los campos técnicos y ambos estados; `CambiarEstadoModal` ahora gestiona energía.
- `backend/database/data/celdas_reales.csv`: listado versionado de 22 celdas reales (DPI, medidor, resistencia de tierra, rangos de numeración dobles, corrientes y coordenadas DMS).
- `CellCsvImporter`: conversión de DMS a decimal, decimales con coma, rangos múltiples y mapeo de observaciones a estados.

### Changed

- `CeldasRebuildSeeder` consume el CSV: 20 celdas reales importadas y 40 referencias `CELDA INEXISTENTE`. Por decisión del usuario, A03 y A04 quedan marcadas como inexistentes.
- La ficha y la versión imprimible de la celda muestran DPI, medidor, resistencia, corrientes y todos los rangos.

## [0.1.0] - 2026-11-26

### Added

- **Panel de Administración de Celdas (RFP)**: KPIs, búsqueda, orden, filtros, subcentral inline, detalle con historial y modal con captura de coordenadas en mapa Leaflet.
- **Escala del padrón**: `GET /api/subscribers/page` y `GET /api/subscribers/summary` con filtros y agregados en SQL, e índices versionados para 100.000 líneas.
- **RBAC por permisos**: catálogo único en `backend/config/permissions.php`, middleware `permission:`, permisos efectivos en `/api/auth/me` y helper `can()` en el frontend. Nuevos roles `GERENTE_AREA`, `JEFE_DEPARTAMENTO` y `ENCARGADO_AREA`.
- **Portal «Mi línea»**: actor externo del abonado con token hasheado y scope de fila por `abonado_nro`.
- **Generación de celdas por lote** (solo SUPERADMIN): previsualización editable y alta transaccional con bitácora por celda.
- **60 celdas históricas**: 30 El Alto (IDs 1–30, `RFP-ELA-001…030`) y 30 La Paz (IDs 31–60, `RFP-LP-001…030`), con ciclo de vida `PLANEADA → INSTALADA → EN_SERVICIO ⇄ SUSPENDIDA → BAJA → RETIRADA` y eventos fechados de bitácora.
- **Datatables**: paginación con 5 filas por defecto, selector 5/10/15/20/25, Inicio/Anterior/números/Siguiente/Fin, numeración correlativa e ID, columnas centradas, Ver/Imprimir y menú de acciones.
- **Versión SemVer 0.1.0** sincronizada entre paquetes, OpenAPI y cachés del service worker.

### Changed

- El modal de Nuevo Operador usa el `Modal` compartido (scroll, Escape, X y clic exterior) y una rejilla de 9 roles.
- La tabla de Usuarios & Roles y la de Celdas comparten patrones visuales y de paginación.
- Los nombres de caché PWA pasan de `v1` fijo a `v${VITE_APP_VERSION}`.

### Fixed

- Celdas reales (ids 4, 5, 11, 15, 17) recuperan sus nombres de campo; el resto se marca como `CELDA INEXISTENTE …`.
- Menú de acciones de usuarios y celdas renderizado en portal: evita recortes en la última fila y scroll espurio.
- Regresión que ocultaba «Carga de Padrón» a ADMIN: nuevo permiso `padron.view`.

[Unreleased]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.4.0
[0.3.21]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.21
[0.3.20]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.20
[0.3.19]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.19
[0.3.18]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.18
[0.3.17]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.17
[0.3.16]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.16
[0.3.15]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.15
[0.3.14]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.14
[0.3.13]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.13
[0.3.12]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.12
[0.3.11]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.11
[0.3.10]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.10
[0.3.9]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.9
[0.3.6]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.6
[0.3.5]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.5
[0.3.4]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.4
[0.3.3]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.3
[0.3.2]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.2
[0.3.1]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.1
[0.3.0]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.3.0
[0.2.0]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.2.0
[0.1.1]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.1.1
[0.1.0]: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/releases/tag/v0.1.0
