import { test, expect } from '@playwright/test';
import { adminToken, loginTestSession, seedAdminToken, seedAdminSession, seedOperatorSession } from './helpers';

/**
 * Humo del Panel de Administración de Celdas: verifica que la vista nueva
 * renderiza (KPIs, tabla, filtros) y captura errores de consola.
 */
test('panel de celdas renderiza sin errores', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  const erroresConsola: string[] = [];
  const erroresPagina: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') erroresConsola.push(msg.text());
  });
  page.on('pageerror', err => erroresPagina.push(String(err)));

  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // El grupo Celdas (RFP) tiene vistas propias en el sidebar.
  await page.getByRole('button', { name: 'Indicadores', exact: true }).click();
  await expect(page.getByText(/Panel de Administraci/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Celdas totales')).toBeVisible();
  await expect(page.getByText('Ocupación media')).toBeVisible();
  await expect(page.getByText('Sin subcentral').first()).toBeVisible();

  await page.getByRole('button', { name: 'Listado general', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Código' })).toBeVisible();
  await expect(page.locator('table tbody tr').first()).toBeVisible();

  await page.screenshot({ path: 'test-results/panel-celdas.png', fullPage: true });

  expect(erroresConsola, 'sin errores de consola').toEqual([]);
  expect(erroresPagina, 'sin pageerror en la vista de celdas').toEqual([]);
});

/** Celdas (RFP): Indicadores y Registros son vistas separadas del menú; la tabla reutiliza listado/filtros/paginación. */
test('menu Celdas RFP separa Indicadores y Registros como vistas propias sin duplicar tabla', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const nav = page.getByRole('navigation', { name: 'Módulos de la consola' });

  // El menú Celdas (RFP) tiene entradas propias y conserva Listado general / Detalle técnico.
  await expect(nav.getByRole('button', { name: 'Indicadores', exact: true })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Registros', exact: true })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Listado general', exact: true })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Detalle técnico', exact: true })).toBeVisible();

  // Indicadores: KPIs/distribución, sin tabla de registros.
  await nav.getByRole('button', { name: 'Indicadores', exact: true }).click();
  await expect(page.getByText(/Panel de Administraci/)).toBeVisible({ timeout: 15_000 });
  await expect(nav.getByRole('button', { name: 'Indicadores', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Celdas totales')).toBeVisible();
  await expect(page.locator('table')).toHaveCount(0);

  // Registros: misma tabla existente, con filtros y paginación; sin KPIs duplicados.
  await nav.getByRole('button', { name: 'Registros', exact: true }).click();
  await expect(nav.getByRole('button', { name: 'Registros', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('table')).toHaveCount(1);
  await expect(page.locator('table tbody tr').first()).toBeVisible();
  await expect(page.getByLabel('Buscar celdas')).toBeVisible();
  await expect(page.getByText('Celdas totales')).toHaveCount(0);
  await expect(page.getByText(/Mostrando\s+1–\d+\s+de\s+\d+\s+registros/)).toBeVisible();

  await page.getByLabel('Buscar celdas').fill('RFP-ELA-001');
  await expect(page.locator('table tbody tr')).toHaveCount(1);
  await expect(page.locator('table tbody tr').first()).toContainText('RFP-ELA-001');

  // Volver no pierde filtros y separa nuevamente indicadores.
  await nav.getByRole('button', { name: 'Indicadores', exact: true }).click();
  await expect(page.locator('table')).toHaveCount(0);
  await expect(page.getByText('Celdas totales')).toBeVisible();
  await nav.getByRole('button', { name: 'Registros', exact: true }).click();
  await expect(page.getByLabel('Buscar celdas')).toHaveValue('RFP-ELA-001');
  await expect(page.locator('table tbody tr')).toHaveCount(1);

  // Listado general y Detalle técnico siguen intactos.
  await nav.getByRole('button', { name: 'Listado general', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Código' })).toBeVisible();
  await nav.getByRole('button', { name: 'Detalle técnico', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Código' })).toBeVisible();
});

/**
 * Verifica los dos botones de la cabecera:
 *  - «Recargar» hace una petición real y mantiene la tabla.
 *  - «Nueva Celda» abre un modal con scroll interno, X y Guardar alcanzables,
 *    la rueda sobre el mapa desplaza el modal y se puede cerrar por Escape,
 *    por la X y por clic en el exterior.
 */
test('botones Recargar y Nueva Celda funcionan', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  const erroresPagina: string[] = [];
  page.on('pageerror', err => erroresPagina.push(String(err)));

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Listado general', exact: true }).click();
  await expect(page.getByText(/Panel de Administraci/)).toBeVisible({ timeout: 15_000 });

  // --- Recargar: petición GET real y tabla intacta ---
  const recarga = page.waitForResponse(
    res => res.url().includes('/api/cells') && res.request().method() === 'GET'
  );
  await page.getByRole('main').getByRole('button', { name: 'Recargar' }).click();
  expect((await recarga).ok(), 'GET /api/cells tras Recargar').toBeTruthy();
  await expect(page.locator('table tbody tr').first()).toBeVisible();

  // --- Nueva Celda: modal con scroll y controles alcanzables ---
  await page.getByRole('button', { name: 'Nueva Celda' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Nueva Celda', { exact: true })).toBeVisible();
  await expect(dialog.locator('#modal-title')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(dialog.getByRole('button', { name: 'Cerrar diálogo' })).toBeVisible();
  await expect(dialog.getByLabel('Número de RFP')).toBeVisible();
  await expect(dialog.getByLabel('Nombre de la celda')).toBeVisible();
  await page.screenshot({ path: 'test-results/nueva-celda-inicial.png' });

  const geometria = await dialog.evaluate(el => ({
    scroll: el.scrollHeight,
    client: el.clientHeight,
    overflow: getComputedStyle(el).overflowY,
  }));
  expect(geometria.overflow, 'el modal debe tener scroll interno').toBe('auto');
  expect(geometria.scroll, 'el formulario debe caber en el modal con scroll').toBeGreaterThan(
    geometria.client
  );

  // El pie (Guardar) debe poderse traer al viewport sin salir del modal.
  const guardar = dialog.getByRole('button', { name: 'Guardar' });
  await guardar.scrollIntoViewIfNeeded();
  const cajaGuardar = await guardar.boundingBox();
  expect(cajaGuardar).not.toBeNull();
  expect(cajaGuardar!.y).toBeGreaterThanOrEqual(0);
  expect(cajaGuardar!.y + cajaGuardar!.height).toBeLessThanOrEqual(900);
  await page.screenshot({ path: 'test-results/nueva-celda.png' });

  // La rueda sobre el mapa NO debe cambiar el zoom de Leaflet.
  const mapa = dialog.getByRole('img', { name: /Mapa para capturar coordenadas/i });
  await mapa.scrollIntoViewIfNeeded();
  const cajaMapa = await mapa.boundingBox();
  expect(cajaMapa).not.toBeNull();
  const tile = mapa.locator('img.leaflet-tile').first();
  const zoomDelTile = async () => {
    const src = await tile.getAttribute('src');
    return src?.match(/\/\d+\/(\d+)\/\d+\.png/)?.[1];
  };
  const zoomAntes = await zoomDelTile();
  await page.mouse.move(cajaMapa!.x + cajaMapa!.width / 2, cajaMapa!.y + cajaMapa!.height / 2);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  expect(await zoomDelTile(), 'scrollWheelZoom desactivado en el mapa').toBe(zoomAntes);

  // La rueda sobre el formulario sí desplaza el modal.
  await dialog.evaluate(el => {
    el.scrollTop = 0;
  });
  const cajaDialog = await dialog.boundingBox();
  expect(cajaDialog).not.toBeNull();
  await page.mouse.move(cajaDialog!.x + cajaDialog!.width / 2, cajaDialog!.y + 40);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  expect(await dialog.evaluate(el => el.scrollTop), 'modal con scroll interno').toBeGreaterThan(0);

  // Cierre por Escape, por X y por clic en el exterior.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Nueva Celda' }).click();
  await dialog.getByRole('button', { name: 'Cerrar diálogo' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Nueva Celda' }).click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();

  expect(erroresPagina, 'sin pageerror al usar los botones').toEqual([]);
});

/** Asistente de generación por lote (solo SUPERADMIN): preview editable y alta transaccional. */
test('generar lote de celdas permite previsualizar, editar y crear', async ({ page, request }) => {
  const sesion = await loginTestSession(request, {
    email: 'testsuperadmin@cotel.bo',
    password: 'TestPass123!',
  });
  expect(sesion, 'login de SUPERADMIN').not.toBeNull();
  await seedOperatorSession(page, sesion!.token, sesion!.operador);
  await seedAdminToken(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Generación por lote' }).click();
  await page.getByRole('button', { name: 'Abrir asistente de lote' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Generar lote de celdas RFP')).toBeVisible();

  await dialog.getByLabel('Cantidad').fill('3');
  await dialog.getByLabel('Prefijo código').fill('RFP-LP');
  await dialog.getByLabel('Dirección base').fill('Av. SMOKE');
  await dialog.getByRole('button', { name: /Previsualizar/ }).click();

  const filas = dialog.locator('tbody tr');
  await expect(filas).toHaveCount(3);
  await page.screenshot({ path: 'test-results/celdas-lote.png' });
  await filas.first().getByLabel(/Código/).fill('RFP-LP-999');
  const respuestaLote = page.waitForResponse(
    res => res.url().includes('/api/cells/lote') && res.request().method() === 'POST' && res.status() === 201
  );
  await dialog.getByRole('button', { name: /Crear 3 celdas/ }).click();
  const creadas = (await (await respuestaLote).json()) as { celdas: Array<{ id: number }> };

  await expect(page.getByText(/3 celdas creadas exitosamente/)).toBeVisible({ timeout: 15_000 });

  // Limpieza: el lote es datos de prueba en la BD local.
  for (const celda of creadas.celdas) {
    await request.delete(`/api/cells/${celda.id}`, { headers: { 'x-admin-token': adminToken } });
  }
});

/** Tabla tipo datatable con las 60 celdas históricas (30 por ciudad). */
test('tabla de celdas pagina 60 registros, filtra por estado y permite ver/imprimir', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Listado general', exact: true }).click();

  const filas = page.locator('table').first().locator('tbody tr');
  await expect(filas).toHaveCount(5);
  await expect(page.getByText(/Mostrando\s+1–5\s+de\s+60\s+registros/)).toBeVisible();
  await expect(filas.first()).toContainText('RFP-ELA-001');
  await expect(filas.nth(3)).toContainText('RFP-ELA-004');
  await page.screenshot({ path: 'test-results/celdas-datatable.png' });

  // Dos vistas sobre la misma fuente: columnas distintas, filtros y paginación compartidos.
  const columnas = page.locator('table').first().locator('thead tr th');
  await expect(columnas).toHaveCount(6);
  await page.getByRole('button', { name: 'Detalle técnico' }).click();
  await expect(columnas).toHaveCount(20);
  await expect(page.getByRole('columnheader', { name: 'Dirección' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Últ. modificación' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Usuarios' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'RFP #' })).toHaveCount(0);
  await expect(filas).toHaveCount(5);
  await expect(page.getByText(/Mostrando\s+1–5\s+de\s+60\s+registros/)).toBeVisible();
  await page.getByRole('button', { name: 'Listado general', exact: true }).click();
  await expect(columnas).toHaveCount(6);

  await page.getByLabel('Filtrar por registro').selectOption('referencias');
  await expect(filas).toHaveCount(5);
  await expect(page.getByText('CELDA A-04 MERCURIO / INGAVI')).toHaveCount(0);
  await page.getByRole('button', { name: /Limpiar filtros/ }).click();

  await page.getByLabel('Filtrar por estado', { exact: true }).selectOption('RETIRADA');
  await expect(filas).toHaveCount(3);
  await expect(page.getByText(/Mostrando\s+1–3\s+de\s+3\s+registros/)).toBeVisible();
  await page.getByRole('button', { name: 'Detalle técnico' }).click();
  await expect(filas).toHaveCount(3);
  await expect(page.getByText(/Mostrando\s+1–3\s+de\s+3\s+registros/)).toBeVisible();
  await page.getByRole('button', { name: /Limpiar filtros/ }).click();
  await expect(filas).toHaveCount(5);

  // La ficha de una celda real muestra los datos técnicos importados.
  await page.getByLabel('Buscar celdas').fill('MERCEDARIO');
  await expect(filas).toHaveCount(1);
  await filas.first().getByRole('button', { name: /Ver celda/ }).click();
  const ficha = page.getByRole('dialog');
  await expect(ficha).toContainText('6_5');
  await expect(ficha).toContainText('440846');
  await expect(ficha).toContainText('2806500');
  await expect(ficha).toContainText('2806859');
  await page.keyboard.press('Escape');

  // Búsqueda ampliada: encuentra por campos técnicos, no solo nombre/RFP/tecnología.
  await page.getByLabel('Buscar celdas').fill('440846');
  await expect(filas).toHaveCount(1);
  await expect(filas.first()).toContainText('MERCEDARIO');
  await page.getByLabel('Buscar celdas').fill('6_5');
  await expect(filas).toHaveCount(1);
  await expect(filas.first()).toContainText('MERCEDARIO');
  await page.getByLabel('Buscar celdas').fill('');

  // Una celda inactiva se puede editar: todos los campos visibles y con valor.
  await page.getByLabel('Buscar celdas').fill('RIO SECO');
  await expect(filas).toHaveCount(1);
  await filas.first().getByRole('button', { name: /Editar celda/ }).click();
  const edicion = page.getByRole('dialog');
  await expect(edicion.getByLabel('Estado de la celda')).toHaveValue('SUSPENDIDA');
  await expect(edicion.getByLabel('Estado eléctrico de la celda')).toHaveValue('APAGADA');
  await expect(edicion.getByLabel('Código DPI')).toHaveValue('6_2');
  await expect(edicion.getByLabel('Número de RFP')).toBeDisabled();

  // Regresión: escribir letra por letra no debe perder el foco del input.
  const nombre = edicion.getByLabel('Nombre de la celda');
  await nombre.fill('');
  await nombre.pressSequentially('RIO SECO EDITADO', { delay: 20 });
  await expect(nombre).toHaveValue('RIO SECO EDITADO');
  const direccion = edicion.getByLabel('Dirección de la celda');
  await direccion.pressSequentially(' · editada', { delay: 20 });
  await expect(direccion).toHaveValue(/editada$/);

  await edicion.getByRole('button', { name: 'Cerrar diálogo' }).click();

  await page.getByLabel('Buscar celdas').fill('');
  await expect(filas).toHaveCount(5);

  await page.getByRole('button', { name: 'Última página' }).click();
  const primerNumero = filas.first().locator('td').first().locator('span').first();
  await expect(primerNumero).toHaveText('56');

  // Menú de acciones y ficha imprimible.
  await filas.first().getByRole('button', { name: /Ver celda/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    const ventana = window as unknown as { __impreso?: boolean; print: () => void };
    ventana.__impreso = false;
    ventana.print = () => {
      ventana.__impreso = true;
    };
  });
  await filas.first().getByRole('button', { name: /Imprimir celda/ }).click();
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __impreso?: boolean }).__impreso)).toBe(true);
});
