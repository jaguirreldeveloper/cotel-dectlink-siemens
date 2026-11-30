import { test, expect } from '@playwright/test';
import { seedAdminSession } from './helpers';

/** Humo del módulo de georreferenciación: KPIs y previsualización de CSV. */
test('módulo de georreferenciación renderiza y previsualiza coordenadas', async ({ page, request }) => {
  const sesion = await seedAdminSession(page, request);
  expect(sesion, 'login de prueba').not.toBeNull();

  const erroresPagina: string[] = [];
  page.on('pageerror', err => erroresPagina.push(String(err)));

  await page.goto('/georreferenciacion');
  await expect(page.getByRole('heading', { name: 'Georreferenciación' })).toBeVisible();
  await expect(page.getByText('Celdas georreferenciadas')).toBeVisible();
  await expect(page.getByText('Abonados por celda (top 10)')).toBeVisible();

  await page.getByRole('button', { name: 'Cargar ejemplo' }).click();
  await page.getByRole('button', { name: 'Previsualizar cambios' }).click();

  const tabla = page.locator('table');
  await expect(tabla).toBeVisible();
  await expect(tabla.locator('tbody tr').first()).toContainText('4');
  await expect(tabla.locator('tbody tr').first()).toContainText('SIN CAMBIOS');

  expect(erroresPagina, 'sin pageerror').toEqual([]);
});
