# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home.spec.ts >> Pagina de inicio >> la barra de navegacion tiene todos los tabs
- Location: e2e\home.spec.ts:12:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#tab-btn-inicio')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('#tab-btn-inicio')

```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Pagina de inicio', () => {
  4  |   test('carga correctamente con titulo y navegacion', async ({ page }) => {
  5  |     await page.goto('/');
  6  |     await expect(page).toHaveTitle(/Agricultura Antigua/);
  7  |     await expect(page.locator('#nav-logo')).toBeVisible();
  8  |     await expect(page.locator('#hero-banner')).toBeVisible();
  9  |     await expect(page.locator('#app-footer')).toBeVisible();
  10 |   });
  11 | 
  12 |   test('la barra de navegacion tiene todos los tabs', async ({ page }) => {
  13 |     await page.goto('/');
> 14 |     await expect(page.locator('#tab-btn-inicio')).toBeVisible();
     |                                                   ^ Error: expect(locator).toBeVisible() failed
  15 |     await expect(page.locator('#tab-btn-campus')).toBeVisible();
  16 |     await expect(page.locator('#tab-btn-biblioteca')).toBeVisible();
  17 |     await expect(page.locator('#tab-btn-academia')).toBeVisible();
  18 |     await expect(page.locator('#tab-btn-comunidad')).toBeVisible();
  19 |     await expect(page.locator('#tab-btn-aiready')).toBeVisible();
  20 |     await expect(page.locator('#tab-btn-recursos')).toBeVisible();
  21 |     await expect(page.locator('#tab-btn-instituciones')).toBeVisible();
  22 |     await expect(page.locator('#tab-btn-perfil')).toBeVisible();
  23 |   });
  24 | 
  25 |   test('el buscador del hero redirige a biblioteca', async ({ page }) => {
  26 |     await page.goto('/');
  27 |     await page.fill('#hero-search-input', 'compost');
  28 |     await page.click('button[type="submit"]');
  29 |     await expect(page.locator('#biblioteca-search-input')).toHaveValue('compost');
  30 |   });
  31 | 
  32 |   test('las metricas se renderizan', async ({ page }) => {
  33 |     await page.goto('/');
  34 |     await expect(page.locator('#home-metrics')).toBeVisible();
  35 |     const metrics = page.locator('#home-metrics > div');
  36 |     await expect(metrics).toHaveCount(4);
  37 |   });
  38 | });
  39 | 
  40 | test.describe('Navegacion entre tabs', () => {
  41 |   test('navega a Biblioteca', async ({ page }) => {
  42 |     await page.goto('/');
  43 |     await page.click('#tab-btn-biblioteca');
  44 |     await expect(page.locator('#biblioteca-section')).toBeVisible();
  45 |   });
  46 | 
  47 |   test('navega a Academia', async ({ page }) => {
  48 |     await page.goto('/');
  49 |     await page.click('#tab-btn-academia');
  50 |     await expect(page.locator('#academia-landing')).toBeVisible();
  51 |   });
  52 | 
  53 |   test('navega a Rutas & Campus', async ({ page }) => {
  54 |     await page.goto('/');
  55 |     await page.click('#tab-btn-campus');
  56 |     await expect(page.locator('#campus-section')).toBeVisible();
  57 |   });
  58 | });
  59 | 
```