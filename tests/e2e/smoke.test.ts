import { expect, test } from '@playwright/test';
import { collectErrors, horizontalOverflow } from './helpers.ts';

test('shows the page cleanly', async ({ page }) => {
  const errors = collectErrors(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Astrochord' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

// The Dark theme's page background, `ink`.
const INK = 'rgb(17, 19, 26)';

test('gives the page its theme', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Astrochord' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', INK);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#11131a');
});

test('has the theme before the app has run', async ({ page }) => {
  const blocked: string[] = [];

  await page.route('**/*.js', (route) => {
    blocked.push(route.request().url());

    return route.abort();
  });
  await page.goto('/');
  expect(blocked).not.toEqual([]);
  await expect(page.getByRole('heading')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', INK);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#11131a');
});

test('loads no sound engine before the first tap, and loads it on the tap', async ({ page }) => {
  const chunks: string[] = [];

  page.on('request', (r) => {
    if (r.url().includes('synth-sounds')) chunks.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByText('Sound starts with your first tap.')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(chunks).toEqual([]);
  await page.getByRole('button', { name: 'C · I', exact: true }).click();
  await expect(page.getByText('Sound on.')).toBeVisible();
  expect(chunks).toHaveLength(1);
});
