import { test, expect } from '@playwright/test';
import { seedAdminSession } from './helpers';

/** Humo de la separación entre mapa limpio, panel de análisis GIS, info GIS y popover de capas. */
test('mapa limpio y panel de análisis GIS con filtros compartidos', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  const erroresPagina: string[] = [];
  page.on('pageerror', err => erroresPagina.push(String(err)));

  // El mapa queda despejado: sin banner, sin filtros ni ranking.
  await page.goto('/map');
  await expect(page.getByText(/Sistema de Información Geográfica/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Geolocalización de Abonados y Cobertura de Estaciones Base Siemens' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'GeoJSON' })).toHaveCount(0);
  await expect(page.getByText('Ocupación por celda', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Filtrar por precisión de coordenadas')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Alternar densidad' })).toHaveCount(0);

  await expect(page.getByRole('button', { name: 'Medir distancias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajustar a extensión' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pantalla completa' })).toBeVisible();

  // Popover «Capas y vista» con los controles visuales que antes vivían en el mapa.
  await page.getByRole('button', { name: 'Abrir panel de capas y vista' }).click();
  await expect(page.getByRole('button', { name: 'OpenStreetMap' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Satélite (Esri)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Topográfico' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Densidad / capacidad' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Radios' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nombres' })).toBeVisible();
  await expect(page.getByLabel('Modo de enlaces')).toBeVisible();
  await expect(page.getByRole('button', { name: 'El Alto', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'La Paz', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Todas', exact: true })).toBeVisible();

  // Navegación: auto-fit, centrado, geolocalización y búsqueda en el popover.
  await expect(page.getByRole('button', { name: 'Auto-encuadrar al filtrar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mi ubicación' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Centroide de visibles' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Más cercano' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Más lejano' })).toBeVisible();
  await expect(page.getByLabel('Buscar abonado en el mapa')).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar panel de capas' }).click();

  // Banner centralizado en la pestaña lateral «GIS · Info y exportación».
  await page.goto('/gis-info');
  await expect(page.getByRole('heading', { name: 'Geolocalización de Abonados y Cobertura de Estaciones Base Siemens' })).toBeVisible();
  await expect(page.getByText(/puntos de acometida FAU/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'GeoJSON' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Google Earth/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir mapa' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir análisis' })).toBeVisible();

  // Navegación al panel de análisis con los controles.
  await page.getByRole('button', { name: 'Abrir análisis' }).click();
  await expect(page).toHaveURL(/\/gis-analisis/);
  await expect(page.getByRole('heading', { name: 'Panel de Análisis GIS' })).toBeVisible();
  await expect(page.getByLabel('Filtrar por precisión')).toBeVisible();
  await expect(page.getByRole('button', { name: /Solo sobrecapacidad/ })).toBeVisible();
  await expect(page.getByText('Ocupación por celda')).toBeVisible();
  await expect(page.getByText(/Exportando \d+ de \d+ abonados visibles/)).toBeVisible();

  await page.getByLabel('Filtrar por precisión').selectOption('reales');
  await expect(page.getByLabel('Filtrar por precisión')).toHaveValue('reales');

  // El filtro compartido vuelve al mapa.
  await page.getByRole('button', { name: /Ver en el mapa/ }).click();
  await expect(page).toHaveURL(/\/map/);
  await expect(page.getByText('filtros activos')).toBeVisible();

  expect(erroresPagina, 'sin pageerror').toEqual([]);
});
