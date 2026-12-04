---
name: cotel-pdf-generator
description: Genera y estandariza reportes/fichas PDF en COTEL DECTlink (Laravel 13, PHP 8.3) usando spatie/laravel-pdf con driver Browsershot/Chromium. Usar al crear o modificar exportaciones PDF en backend/, endpoints /api/* de reportes/fichas, vistas Blade PDF, encabezados/pies institucionales, paginación "Página X de Y", normalización UTF-8/UTC-4 y campos vacíos.
---

# COTEL PDF Generator

## Objetivo
Generar PDFs backend consistentes para COTEL DECTlink (fichas RFP/celdas, reportes operativos, auditoría, actas técnicas) con identidad institucional, legibilidad, sin solapes, UTF-8 correcto y metadatos auditables.

## Estado actual del proyecto (verificar antes de usar)
- **Paquete**: `spatie/laravel-pdf ^2.14` instalado en `backend/` (PR #72, rama `chore/install-laravel-pdf` al momento de crear esta skill).
- **Driver**: `browsershot` por defecto (`backend/config/laravel-pdf.php`, publicado).
- **Dependencia PHP**: `spatie/browsershot ^5.5` instalada.
- **Dependencia JS**: `puppeteer@24.15.0` instalada en raíz con `PUPPETEER_SKIP_DOWNLOAD=true`.
- **Runtime verificado localmente**: Brave portable funciona como binario Chromium.
  - `LARAVEL_PDF_CHROME_PATH=D:\portapps\brave-portable\app\brave.exe`
  - `LARAVEL_PDF_NODE_MODULES_PATH=D:\dev\cotel-dectlink-siemens\node_modules`
  - `LARAVEL_PDF_NO_SANDBOX=true` (si se requiere en entorno)
- **Smoke test OK**: `Pdf::html('<h1>Test</h1>')->base64()` devuelve `%PDF-1.4`.

Si el runtime no está disponible, no fingir éxito: reportar bloqueo y validar driver alternativo (`dompdf` solo para prototipo, con limitaciones de fidelidad/paginación).

## Alcance
- **Incluye**: exportación PDF backend desde `/api/*`, descarga/inline de PDF, Blade PDF, layout institucional, normalización de datos, RBAC, tests.
- **No incluye por defecto**: reemplazar la impresión web actual (`@media print` / `PrintReport*`) salvo pedido explícito. La exportación PDF es complementaria.
- **Frontend React 19**: solo consume endpoint autenticado (blob/descarga), muestra loading/error; no captura DOM a PDF.

## Arquitectura obligatoria
- **Servicio**: `backend/app/Services/Pdf/CotelPdfService.php` (punto único de generación).
- **Vistas**: `backend/resources/views/pdf/` con layout maestro `pdf/layouts/institutional.blade.php`.
- **Formateo**: helper/servicio `backend/app/Support/PdfFormatter.php` (o equivalente) para normalizar valores.
- **Controller**: delgado; valida input, autoriza, consulta datos, llama servicio, retorna PDF.
- **Colas**: no depender de tablas Laravel jobs en esquema COTEL. Para fichas/reportes individuales, respuesta síncrona. `saveQueued()` solo si hay infraestructura de cola real y se decide explícitamente.

## Seguridad y RBAC
- Endpoint bajo `/api/*` con middlewares existentes (`operator`, `role`, `permission` según caso).
- Reutilizar permisos existentes cuando aplique (`reports.view`, `cells.view`, etc.); no crear permisos nuevos sin necesidad.
- No exponer datos fuera del scope del operador. Respetar filtros y reglas de negocio actuales.
- Respuesta sensible: `Cache-Control: private, no-store`.
- Nombre de archivo sanitizado (kebab-case, ASCII-safe).

## Contrato recomendado de CotelPdfService
```php
$pdfService->generate([
    'view' => 'pdf.rfp.cell-sheet',
    'filename' => 'COTEL-DECTlink-Ficha-RFP-ELA-003.pdf',
    'disposition' => 'attachment', // o 'inline'
    'paper' => 'a4', // a4|letter
    'orientation' => 'portrait', // portrait|landscape
    'header' => [
        'system' => 'COTEL R.L. — Siemens DECTlink',
        'module' => 'Panel de Celdas RFP',
        'title' => 'Ficha de celda: ...',
        'code' => 'RFP-ELA-003',
        'id' => 3,
    ],
    'meta' => [
        'generated_by' => $operador->email,
        'generated_at' => now()->timezone('America/La_Paz'),
        'classification' => 'COTEL DECTlink — Uso interno',
        'filters' => ['Estado: Activa', 'Municipio: El Alto'],
    ],
    'data' => $normalizedData,
]);
```

## Layout institucional (Blade)
Todas las vistas PDF extienden `pdf.layouts.institutional`.

### Reglas CSS/HTML
- `<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>`
- Fuente UTF-8 compatible (p.ej. `DejaVu Sans`) con fallback.
- `@page` con márgenes suficientes para header/footer; no solapar contenido.
- Para tablas anchas usar `@page { size: A4 landscape; }` (named page si hay mezcla).
- `thead { display: table-header-group; }` y `tfoot { display: table-footer-group; }` cuando aplique.
- `tr, .card, .block { break-inside: avoid; page-break-inside: avoid; }`.
- Evitar `position: fixed` frágil si el driver tiene soporte nativo de header/footer; con Browsershot preferir `->headerView()/->footerView()` o `headerHtml/footerHtml` del paquete.

### Encabezado
- Izquierda: `COTEL R.L. — Siemens DECTlink` / `Gestión de Planta Externa` + módulo.
- Derecha: tipo documento + `Código` / `ID`.
- Título principal de ficha/reporte separado por línea divisoria.
- Filtros/resumen en flujo normal (primera página) si son largos; no truncar información crítica.

### Pie de página
- `COTEL DECTlink — Uso interno`
- `Generado por: {email}` | `Generado: {fecha_hora} (UTC-4)`
- `RFP/ID: {id}` | `Código: {codigo}` cuando aplique
- Numeración: **`Página X de Y`**.

## Paginación "Página X de Y" con spatie/laravel-pdf v2
Con driver Browsershot/Chromium, usar el mecanismo soportado por el paquete para header/footer (no asumir que `counter(pages)` CSS funciona igual en todos los motores). Verificar en la versión instalada:
- Preferir `headerView/footerView` o `headerHtml/footerHtml` del paquete.
- Usar las directivas/variables soportadas por la versión instalada para número de página y total (`@pageNumber`, `@totalPages` en vistas de header/footer si aplica en esta versión; confirmar antes de usar).
- Criterio de aceptación: el total real de páginas coincide en el PDF generado.

## Normalización de datos (PdfFormatter)
Centralizar en `PdfFormatter`:
- `text(?string $v): string` — trim, null/'' => `—` o `No registrado` según contexto.
- `dateTimeLaPaz($v): string` — formato proyecto, zona `America/La_Paz`, incluir `UTC-4`.
- `number($v, $decimals=0): string`
- `unit($v, string $unit): string` — ej. `12 canales`, `3.2 km`, `4 Ω`.
- `coords($lat,$lng): string`
- `boolLabel($v): string`
- `list($items): string` — unir con separador legible o `—`.

Reglas:
- Escapar HTML con Blade `{{ }}`. `{!! !!}` solo para HTML confiable y justificado.
- Eliminar caracteres de control. Mantener UTF-8.
- No dejar celdas vacías ambiguas.

## Tablas y legibilidad
- Tablas anchas: landscape.
- `th` con contraste alto, fondo claro, texto oscuro, bold.
- `td` alineado arriba, `word-break: break-word`.
- Tamaño mínimo legible (no bajar de 9-10px en datos según densidad).
- Repetir `thead` en cada página.
- Evitar filas cortadas: `break-inside: avoid`.
- Incluir total de registros/filas y filtros aplicados.

## Endpoint y respuesta
Ejemplo: `GET /api/reports/celdas/pdf?...` o `GET /api/cells/{id}/sheet.pdf`.
- Validar con FormRequest cuando haya filtros.
- Autorizar con permiso/rol.
- Responder:
  - `Content-Type: application/pdf`
  - `Content-Disposition: attachment; filename="...pdf"` (o inline)
  - `Cache-Control: private, no-store`

## Tests / verificación
- **PHP**: `vendor/bin/pint --dirty --format agent` después de cambios PHP.
- **Static analysis**: Larastan/phpstan según configuración del proyecto.
- **Feature tests**: auth 401/403, permiso correcto 200, content-type PDF, filename/disposition, smoke de contenido si el test harness lo permite.
- **Manual**: abrir PDF, verificar UTF-8, header/footer en todas las páginas, sin solape, `Página X de Y` correcto, campos nulos como `—/No registrado`, fecha UTC-4, operador correcto.

## Checklist antes de cerrar
- [ ] PDF abre sin corrupción; UTF-8 correcto.
- [ ] Encabezado/pie en todas las páginas, sin solapar contenido.
- [ ] `Página X de Y` refleja total real.
- [ ] Nulos/vacíos normalizados (`—`/`No registrado`).
- [ ] Fecha/hora en `America/La_Paz (UTC-4)` y operador autenticado.
- [ ] RBAC aplicado en endpoint.
- [ ] Filename sanitizado y headers HTTP correctos.
- [ ] Pint/Larastan/tests pasan según alcance.
