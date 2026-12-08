import { test, expect } from '@playwright/test';

test.describe('Pagina de inicio', () => {
  test('carga el encabezado, contenido principal y pie de pagina', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Laboratorio Respaldo Terra/);
    await expect(page.getByRole('link', { name: /Laboratorio Respaldo Terra/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Laboratorio Respaldo Terra', level: 1 })).toBeVisible();
    await expect(page.getByText(/Sabiduría milenaria para el cultivo del presente/)).toBeVisible();
    await expect(page.locator('#app-footer')).toBeVisible();
  });

  test('muestra los enlaces de navegación actuales', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Navegación principal' });
    for (const name of ['Inicio', 'Campus', 'Biblioteca', 'Recursos', 'Comunidad', 'Instituciones']) {
      await expect(navigation.getByRole('link', { name, exact: true })).toBeVisible();
    }
  });

  test('el buscador global devuelve resultados', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'Buscar en toda la plataforma' }).fill('compost');
    const results = page.getByRole('listbox');
    await expect(results).toBeVisible({ timeout: 15_000 });
    await expect(results.getByRole('option').first()).toBeVisible();
  });

  test('renderiza las métricas que entrega el catálogo', async ({ page }) => {
    await page.goto('/');
    const metricsHeading = page.getByRole('heading', { name: 'Números que Inspiran' });
    await expect(metricsHeading).toBeVisible();

    const metricCards = page.locator('section')
      .filter({ has: metricsHeading })
      .locator('[data-carousel-card]');
    await expect(metricCards).toHaveCount(8);
    await expect(metricCards.first()).toContainText('95%');
  });
});

test.describe('Navegacion', () => {
  test('abre Biblioteca desde la navegación principal', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Navegación principal' });
    await navigation.getByRole('link', { name: 'Biblioteca', exact: true }).click();
    await expect(page).toHaveURL(/\/biblioteca$/);
    await expect(page.locator('#biblioteca-section')).toBeVisible();
  });

  test('carga el dashboard y abre el catálogo de Academia', async ({ page }) => {
    await page.goto('/academia');
    await expect(page.locator('#academia-dashboard')).toBeVisible();
    await page.getByRole('button', { name: /Ver todos|Explorar Cursos/ }).click();
    await expect(page.locator('#academia-landing')).toBeVisible();
  });

  test('abre Campus desde la navegación principal', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Navegación principal' });
    await navigation.getByRole('link', { name: 'Campus', exact: true }).click();
    await expect(page).toHaveURL(/\/campus$/);
    await expect(page.locator('#campus-section')).toBeVisible();
  });
});
