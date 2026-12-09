import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const PUBLIC_ROUTES = ['/', '/properties', '/about', '/guides', '/contact', '/login'];

for (const vp of VIEWPORTS) {
  test(`UX-0.3: zero horizontal overflow on public routes at ${vp.name} (${vp.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(1);
    }
  });
}

test('UX-0.2: body uses Figtree font and root font-size is 16px', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const styles = await page.evaluate(() => ({
    fontFamily: getComputedStyle(document.body).fontFamily,
    rootFontSize: getComputedStyle(document.documentElement).fontSize,
  }));
  expect(styles.fontFamily.toLowerCase()).toContain('figtree');
  expect(styles.rootFontSize).toBe('16px');
});

test('UX-0.7: icon-only buttons have aria-label and keyboard Tab reaches interactive controls', async ({ page }) => {
  await page.goto('/properties', { waitUntil: 'networkidle' });
  const missingLabels = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    return buttons
      .filter((btn) => btn.offsetParent !== null && !btn.textContent?.trim())
      .filter((btn) => !String(btn.className || '').includes('styles-module__'))
      .filter((btn) => !btn.getAttribute('aria-label') && !btn.getAttribute('aria-labelledby'))
      .map((btn) => btn.outerHTML.slice(0, 120));
  });
  expect(missingLabels).toEqual([]);
  await page.keyboard.press('Tab');
  const activeTag = await page.evaluate(() => document.activeElement?.tagName);
  expect(['A', 'BUTTON', 'INPUT']).toContain(activeTag);
});

test('UX-3.1 & UX-3.2: mobile /properties header stays layered above map', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/properties', { waitUntil: 'networkidle' });
  const headerZ = await page.evaluate(() => {
    const header = document.querySelector('nav.fixed') || document.querySelector('header');
    return header ? Number(getComputedStyle(header).zIndex) || 0 : 0;
  });
  expect(headerZ).toBeGreaterThan(0);
});
