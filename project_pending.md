# Tareas Pendientes — COTEL DECTlink Siemens

> Última actualización: 2026-11-30

## ✅ Completadas

### Sidebar + Control de Colapso (2026-11-30, post-v0.3.9)
- [x] **PR #32** — quitar el botón de colapso del header global; el chevron del sidebar (`ChevronLeft`/`ChevronRight`) queda como **control único** en desktop; drawer móvil intacto; props `onToggleSidebar`/`sidebarCollapsed` retiradas de `UnifiedHeader`; estado `sidebarCollapsed` sigue persistente.
- [x] **PR #33** — **Flyout en modo colapsado**: en desktop con sidebar colapsado, cada grupo muestra panel flotante (`role="menu"`, `aria-label`) con nombre del grupo + tabs; hover/foco/click; `Esc`, click fuera, scroll/resize, `mouseleave` + schedule close; `position: fixed` + `maxHeight`/`overflowY` (evita clipping); `renderTab` con `forceLabels`; se cierra al expandir; persistencia `sidebar-collapsed` intacta.
- [x] **PR #34** — docs: handoff/lanzamiento a v0.3.9 + sidebar.
- [x] **PR #35** — **Persistencia de grupos abiertos/cerrados**: `openGroups` en `localStorage` (`sidebar-open-groups`), filtra ids válidos, tolera JSON inválido.
- [x] **PR #36** — **Búsqueda rápida de módulos + `Ctrl/Cmd+K`**: filtro por nombre de grupo/tab, `Esc`/limpiar, grupos forzados abiertos, expande si colapsado, móvil + desktop.
- [x] **PR #37** — **Badges dinámicos** por tab: `dynamicBadges?: Partial<Record<AppTabId, number>>`; resolución `dynamicBadges` > `table`/`recordCount` > `audit`/`auditIssueCount` > `tab.badge`; `badgeFor` reutilizado en `renderTab` y `activeCount`.
- [x] **PR #39** — **Revert de PR #38**: se retira «Accesos recientes + fijados (pinned)» para **no duplicar** opciones y **respetar la agrupación original de menús**; sidebar vuelve al estado de PR #37.
- [x] **PR #41** — **Botón de colapso con tooltip + «Módulos» centrado**: chevron muestra tooltip nativo (`title`) «Colapsar barra lateral» / «Expandir barra lateral» al pasar el mouse; `aria-label`/`aria-expanded` intactos; header `relative` con span `absolute inset-x-0 text-center pointer-events-none`, botón `relative z-10`; «Módulos» centrado cuando expandido, oculto en colapsado; en colapsado el botón queda solo a la derecha.

### GIS Cobertura + Navegación y Centrado (2026-11-30, releases v0.3.8 → v0.3.9)
- [x] **v0.3.8** — El mapa de Cobertura GIS muestra **solo celdas con usuarios asignados** y descarta las marcadas `CELDA INEXISTENTE …` (helper `gisVisibility.ts` → `celdasVisiblesConAbonados`); banner «Geolocalización de Abonados y Cobertura de Estaciones Base Siemens» + exports GeoJSON/KML movidos a la nueva pestaña lateral **«GIS · Info y exportación»** (`/gis-info`, `GisInfoView`).
- [x] **v0.3.9** — Navegación y centrado del mapa GIS: toggle **«Auto-encuadrar al filtrar»**, botón **«Mi ubicación»** (geolocalización + marcador temporal), **«Centroide de visibles»**, **«Más cercano»**, **«Más lejano»**, caja **búsqueda con autocompletado** (máx. 8), **atajos de teclado** (`+`/`-` zoom, flechas pan, `Esc` limpiar, `F` encuadre, `M` medir, `L` leyenda), control de escala, URL (`?lat&lng&z&base`) y memoria (`gis-last-view`).
- [x] Frontend GIS: `GisFiltersContext` compartido (sin cambios de contrato); E2E Playwright actualizado (18/18 chromium) con aserciones de los nuevos controles.

### Correcciones 2026-11-10 (regresiones de los commits del 9 de noviembre)
- [x] `GET /api/subscribers` respondía un objeto indexado por `nro` en vez de una lista (rompía `Array.isArray()` en el frontend y caía a modo demo): `array_values()` en `SubscribersController::index` — `d3c9a74`.
- [x] Frontend en rojo: JSDoc cerrado prematuramente por `/* redirect ... */` y `self.handleSuccess` inválido en `useOperationFeedback.ts`; label `exit:` y `Sentry.setTag` fuera del guard en `main.tsx`; warnings de ESLint en `LoadingOverlay`/`AppSidebar` — `0b3c925`.
- [x] `@sentry/react` declarado en `package.json` pero ausente de `pnpm-lock.yaml`, y código con APIs v7 (`BrowserTracing`, `configureScope`, `startTransaction`) → instalado y portado a v8 — `0b3c925`.
- [x] Rate limit `throttle:padron-cargas`: lecturas (`GET padron/cargas[/id]`) exentas y escrituras de 3/min a 10/min (flujos legítimos y `PadronCargasTest` recibían 429) — `5e8f389`.
- [x] PHPStan nivel 5 de 34 a 0 errores: `sentry/sentry-laravel ^5.0` no tiene versión estable → ajustado a `^4.29` e instalado; eliminada la llamada a `Integration::init()` (inexistente); `PadronCache::clear()` reescrito sin el barrido crudo con Redis `KEYS`/`DEL`; constante `MIN_REFRESH_INTERVAL` sin uso eliminada — `fc91ab5`.
- [x] Variables `PADRON_CACHE_*` documentadas en `backend/.env.example` (y `CACHE_STORE` duplicado eliminado) — `52881f5`.
- [x] `pnpm run test` raíz no funcionaba: `backend/package.json` sin `name` ni script `test` — `00b65b9`.
- [x] Rediseño corporativo «panel de instrumentación» commiteado (`DESIGN.md`, `PRODUCT.md`, tema claro/oscuro, badges WCAG AA, sidebar móvil) — `b9110a8`.
- [x] Skill `impeccable` y comando `/impeccable` de OpenCode trackeados en `.opencode/` — `18f12c0`.
- [x] WIP de Web Push descartado (migración `push_subscriptions` + `WebPushNotification`, sin dependencias ni endpoints) — decisión del usuario.
- [x] `pnpm run smoke` respondía 401 en los tres endpoints: `scripts/src/commands/smoke.ts` no enviaba credenciales → ahora envía `x-admin-token` con prioridad `SMOKE_ADMIN_TOKEN` → `backend/.env` → entorno (el orden importa: `cli.ts` importa `db-check.ts`, que ejecuta `dotenv.config()` y contamina `ADMIN_TOKEN` con el `scripts/.env` obsoleto `dev-token-123`); CI expone el secret `SMOKE_ADMIN_TOKEN` — `4600f64`.

### Reorganización de las 3 tablas de abonados (2026-11-10, 9 commits, todos pusheados)
Plan de 5 fases sobre las vistas Padrón / Abonados por Celda / Detalle por Celda, previo a esto la base geo y la paginación:
- [x] Base geo honesta: `coordsReales` + helpers de mapa en `shared/utils/geo.ts` — `cdb51fd`.
- [x] Columnas GEO y MAPA en las tablas de abonados (coordenadas reales y enlace al mapa con semántica común por vista) — `3cccfa0`.
- [x] Paginación compartida 5/10/15/20/25 con defecto 10 (`shared/utils/pagination.ts`) — `ef63e4d`.
- [x] Presentación de tablas: cabecera/primera columna sticky, alineación numérica (`tabular-nums`, mono) y `EmptyState` conservando sus textos — `d6d321d`.
- [x] Registro compartido de columnas `entities/subscriber/columns.tsx`: `RESUMEN_COLUMNS` (6 col) ⊂ `DETALLE_COLUMNS` (15 col), con contrato de subconjunto validado por `subscriberColumns.test.ts` (6 tests) — `20effac`.
- [x] Abonados por Celda usa `RESUMEN_COLUMNS` (Nro, Teléfono, Nombre, Zona, Estado, Señal); `Th` acepta alineación centrada — `a74ff8d`.
- [x] Detalle por Celda usa `DETALLE_COLUMNS` (15 col, agrega Tiempo Dep., Falla y GPS mejorada); `SortableTh` acepta centrado — `d710a02`.
- [x] Padrón con franja de resumen + chips de estado: `summary.ts` (`summarizeRecords`, `OPERATIONAL_STATUSES`), conteos sobre `baseFiltered` (todos los filtros salvo estado), select de estado eliminado, enlace Mapa con `stopPropagation`; 4 tests en `recordSummary.test.ts` — `5de4276`.
- [x] Drill-down Padrón → Abonados por Celda: `onOpenCelda` en `DataTable`, estado `drilldownCelda` en `App.tsx`, `initialCelda` en `CellUsersView` (ignora NaN/celda inexistente) — `1e7893b`.

### Backend / Calidad
- [x] Adoptar `larastan/larastan` y llevar PHPStan a 0 errores (resuelto acceso a propiedades dinámicas en `App\Models\Cell`).
- [x] Limpiar 160 warnings de ESLint en frontend + 6 warnings en vistas recientes (`BrandedLoginView` y `CeldasCrudView`). 0 errores, 0 warnings.
- [x] CRUD de celdas (RFP) implementado en `CellsController` (`POST /api/cells`, `PATCH /api/cells/{id}`, `DELETE /api/cells/{id}`) con bitácora de infraestructura y validaciones RBAC.
- [x] Activar `RequireRoleTest` (3 tests) y corregir `OperatorToken::create()` → `generate()`.
- [x] Eliminar componente `AppTabs` no utilizado (conservar tipo `AppTabId`).
- [x] Corregir conteo de tests en README (116).
- [x] Proteger las lecturas de la API con el middleware `operator` (401 sin sesión) y limitar el login a 6 intentos/minuto.
- [x] Reutilizar `OperatorToken::resolveToken()` para autenticar el stream SSE por query param (`EventSource` no admite cabeceras).
- [x] Tipar las filas del padrón con `@phpstan-type FilaPadron` en `PadronBatchLoader` y recuperar PHPStan nivel 5 en 0 errores (regresión del commit de enlaces GIS).

### Base de datos
- [x] Añadir `ACTIVO` al `CHECK (estado_servicio)` (migración de pruebas + producción).
- [x] Añadir `SIN DATO` al `CHECK (estado_operativo)`.
- [x] Crear migración `supabase/migrations/20261029100000_sync_estado_checks.sql` y `backend/database/migrations/2026_10_29_100000_sql_sync_estado_checks.php`.
- [x] Aplicar migraciones pendientes `padron_cargas` y `sync_estado_checks` en base de datos PostgreSQL local (`cotel_dectlink`).
- [x] Corregir declaración `DECLARE t text;` en `backend/database/sql/20261027300000_padron_cargas.sql`.
- [x] Fusionar `origin/main` (commits del bot qwen.ai) y corregir `20261031100000_sin_dato_estado_operativo.sql` para no referenciar la tabla inexistente `abonados_dect`; aplicada y registrada en Supabase.
- [x] Omitir filas `RECHAZADO` del detalle del lote en `PadronCargasController::store`.
- [x] Verificar en Supabase las 13 migraciones de `supabase_migrations.schema_migrations` (incluidas `sync_estado_checks` y `sin_dato_estado_operativo`); los CHECK ya aceptan `ACTIVO` y `SIN DATO`.

### Frontend
- [x] Vistas de gestión de celdas implementadas: `celdas-crud`, `cell-detail`, `cell-users` integradas en `App.tsx` y navegación.
- [x] UI de gestión de cargas por lote (`PadronCargasView`): subir CSV (ADMIN+), listar/detalle, aplicar y anular (solo SUPERADMIN), con RBAC en sidebar.
- [x] Corrección de codificación del badge "Conectado a BD" (punto medio `·`) en `UnifiedHeader`.
- [x] Compilación exitosa del frontend (`pnpm run build`) y sincronización de assets a `backend/public/`.
- [x] Mostrar el nombre real de la celda (`celdaNombre`) en tabla, ficha, GPS, fichas técnicas, operaciones y gráficos.
- [x] Mapa GIS con celdas reales de `/api/cells`, etiquetas permanentes, enlaces celda ↔ abonado e inspector de celda.
- [x] Tokens de sesión en `sessionStorage` por defecto (`localStorage` solo con «Recordarme») y sin `VITE_ADMIN_TOKEN` en el bundle.

### Tests
- [x] Tests Vitest para funciones puras: `rfCalculations`, `recordFilters`, `roles`, `geo`, `pagination` + nuevos `subscriberColumns` (6) y `recordSummary` (4) → **38 tests en 7 archivos**.
- [x] 120 tests PHPUnit (backend) — todos verdes (461 assertions).
- [x] Specs e2e Playwright migrados de «Modo Consulta» (datos demo locales) a **sesión real de operador** para validar el padrón de la BD.
- [x] Lecturas e2e autenticadas: `x-admin-token` en `/api/subscribers` y `/api/work-orders` (incluidos los `expect.poll` de `status-change`).
- [x] `seedAdminSession`/`loginTestSession` en `frontend/playwright/helpers.ts`, con caché por cuenta para no agotar el throttle de login (6/min).
- [x] Playwright e2e: **8/8 verdes** sobre `main` (con `PW_CHANNEL=chromium`).
- [x] Job `e2e` de GitHub Actions habilitado (`.github/workflows/ci.yml`): backend SQLite aislado (`database/ci.sqlite`), `migrate:fresh` + `E2eSeeder`, Playwright Chromium y subida de trazas si falla.
- [x] `E2eSeeder` idempotente y exclusivo de SQLite (`testadmin@cotel.bo`, `testsuperadmin@cotel.bo`, zona, cliente, celda, 2 abonados `C/SERV.` y cuadrilla), con guard para no tocar PostgreSQL.
- [x] `E2eSeederTest` (Pest) valida contrato de datos e idempotencia del seeder.
- [x] Simulación local del job CI completa (SQLite temporal + seeder): Playwright **8/8** con `CI=1 PW_CHANNEL=chromium ADMIN_TOKEN=ci-admin-token`.

## 📊 Línea base de verificación (todo verde)
- `pnpm run typecheck` ✅ (0 errores en frontend, scripts y types)
- `pnpm run lint` ✅ (0 errores; 16–19 warnings preexistentes sin relación con el cambio)
- `pnpm run build` ✅
- `pnpm run test` (raíz: frontend + scripts + backend) ✅
- Vitest: 80 tests (13 archivos) ✅
- Pest / PHPUnit: 120 tests, 461 assertions ✅
- PHPStan nivel 5: 0 errores ✅
- Frontend build: ✅ Generado y copiado a `backend/public`
- Playwright e2e: **18/18 ✅** (con `PW_CHANNEL=chromium`)
- Servidores: Backend `:8010` y Frontend `:5173` (en `127.0.0.1`; FE en `http://127.0.0.1:5173`, BE en `http://127.0.0.1:8010`)

## 🗂️ Estado del repositorio
- `main` sincronizada con `origin/main`, HEAD `461de42`, árbol limpio (+ esta documentación).
- Últimos commits: `461de42` tooltip colapso + «Módulos» centrado (#41), `0b5d7db` docs (#40), `6b5a6f4` Revert accesos recientes/fijados (#39), `b664b70` (#38), `0365e0d` badges dinámicos (#37), `8c375c0` búsqueda rápida + Ctrl+K (#36), `b3611cb` persistir grupos (#35), `4209a9d` docs (#34), `a61783d` flyout (#33), `3324061` colapso único (#32), `b665cbc` release v0.3.9 (#30).
- Releases publicados: **v0.3.9** (tag `v0.3.9`, PR #30) → **v0.3.8** (PR #28) → **v0.3.7** (PR #27) → **v0.3.6** (PR #26) → ...
- PRs recientes integrados: #26–#41 (release v0.3.9 + sidebar + handoff; #38 revertido por #39; #40 docs; #41 tooltip colapso + «Módulos» centrado).
- Rama `feat/celdas-enlaces-mapa` (`cdfbc48`) conservada como respaldo en `origin`.
- `backend/public/` ya no versiona `assets/` ni `index.html` (ignorados en `backend/.gitignore`): se generan con `pnpm run build` (vite build + `copy:dist`).

## 🖥️ Entorno
- Windows / PowerShell. Disco C con ~700 MB libres tras limpieza.
- Chromium 1248 instalado en `%LOCALAPPDATA%\ms-playwright`; **Chrome del sistema no está instalado**, por eso los e2e deben lanzarse con `PW_CHANNEL=chromium`.
- BD local PostgreSQL `cotel_dectlink` (verificada vía API el 2026-11-10): **244** abonados, **5** celdas (ids 4, 5, 11, 15, 17 — solo la 4 con lat/lng), **48** zonas, **235** clientes, **44** registros de bitácora, **6** órdenes de trabajo. (Los conteos antiguos 216/4/41/212/0 que circulan en docs eran de Supabase.)
- Backend Laravel en `:8010`, frontend Vite en `:5173`.

## ⏳ Pendientes
- [ ] Revisar en el navegador el resultado del workflow tras el push: https://github.com/jaguirreldeveloper/cotel-dectlink-siemens/actions (no verificable desde la CLI: `gh` no está instalado y el repo es privado).
- [ ] Resolver la **facturación de GitHub Actions** (bloqueo previo para merges; ya se usó el procedimiento relax → merge → restore en PRs #26–#39).

## 🚀 Para continuar (mañana)
1. `git log --oneline -15` para ver los últimos commits (main `6b5a6f4`, revert #39, badges dinámicos #37, búsqueda + Ctrl+K #36, persistir grupos #35, flyout #33, colapso único #32, release **v0.3.9** #30).
2. `pnpm run typecheck && pnpm --filter frontend lint && pnpm run build && pnpm --filter frontend test` para confirmar baseline (Vitest 80 + Pest 120/461 + build ✅).
3. `$env:PW_CHANNEL='chromium'; pnpm run test:e2e` para el humo completo (18 tests en 2 specs); servidores en `:5173` / `:8010`.
4. Atacar los **Pendientes** (facturación GitHub Actions y revisión del workflow).
5. Ideas abiertas tras la reorganización: completar lat/lng de las celdas 5, 11, 15 y 17 (solo la 4 tiene coordenadas), y valorar drill-down inverso (Detalle por Celda ← Padrón).
6. Recordar: una tarea = un commit, verificar antes de commitear.

## 📝 Cuentas / credenciales útiles
- Operador de prueba e2e: `testadmin@cotel.bo` / `TestPass123!` (rol ADMIN).
- Superadmin de prueba e2e: `testsuperadmin@cotel.bo` / `TestPass123!` (rol SUPERADMIN).
- Admin token backend: ver `backend/.env` (`ADMIN_TOKEN`).
- PostgreSQL local: user `cotel` / pass `cotel123` / db `cotel_dectlink`.
