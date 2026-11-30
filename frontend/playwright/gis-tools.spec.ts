import { test, expect } from '@playwright/test';
import { seedAdminSession } from './helpers';

/** Humo de las herramientas avanzadas de Cobertura GIS. */
test('GIS ofrece capas, precisión, medición y exportación filtrada', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  const erroresPagina: string[] = [];
  page.on('pageerror', err => erroresPagina.push(String(err)));

  await page.goto('/map');
  await expect(page.getByText(/Sistema de Información Geográfica/)).toBeVisible();

  await expect(page.getByRole('button', { name: 'Satélite' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Topográfico' })).toBeVisible();
  await expect(page.getByLabel('Filtrar por precisión de coordenadas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Medir distancias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ocultar panel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pantalla completa' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Densidad / capacidad' })).toBeVisible();
  await expect(page.getByText('Ocupación por celda', { exact: true })).toBeVisible();
  await expect(page.getByText(/sobrecapacidad/).first()).toBeVisible();
  await expect(page.getByText(/Exportando \d+ de \d+ abonados visibles/)).toBeVisible();

  await page.getByRole('button', { name: 'Satélite' }).click();
  await expect(page.getByRole('button', { name: 'Satélite' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByLabel('Filtrar por precisión de coordenadas').selectOption('reales');
  await expect(page.getByLabel('Filtrar por precisión de coordenadas')).toHaveValue('reales');

  await page.getByRole('button', { name: 'Medir distancias' }).click();
  await expect(page.getByRole('button', { name: 'Medición activa' })).toBeVisible();
  await expect(page.getByText('Haz clic en el mapa para marcar puntos')).toBeVisible();

  await page.getByRole('button', { name: 'Densidad / capacidad' }).click();
  await expect(page.getByRole('button', { name: 'Ocultar densidad' })).toBeVisible();

  await page.getByRole('button', { name: /Solo sobrecapacidad/ }).click();
  await expect(page.getByRole('button', { name: /Solo sobrecapacidad/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Solo sobrecapacidad/ }).click();

  await page.getByRole('button', { name: 'Ocultar panel' }).click();
  await expect(page.getByRole('button', { name: 'Mostrar panel' })).toBeVisible();

  expect(erroresPagina, 'sin pageerror').toEqual([]);
});
