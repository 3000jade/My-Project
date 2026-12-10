import { test, expect, type Page } from '@playwright/test';

const TARGET_PROPERTY_URL = '/properties/caa0e38c-c68c-403d-82d7-cac2d48af4d4';

async function openListingPage(page: Page): Promise<string> {
  await page.goto(TARGET_PROPERTY_URL, { waitUntil: 'domcontentloaded' });
  const nav = page.locator('nav[aria-label="Brochure Sections"]');
  const loadedTarget = await nav.isVisible({ timeout: 5000 }).catch(() => false);
  if (loadedTarget) {
    return TARGET_PROPERTY_URL;
  }

  // Fallback to first available listing on /properties
  // Split Map mode pins the card on first click ("Click again for details") and opens on second click.
  await page.goto('/properties', { waitUntil: 'domcontentloaded' });
  const firstViewDetailsBtn = page.getByRole('button', { name: 'View Details' }).first();
  await expect(firstViewDetailsBtn).toBeVisible({ timeout: 10000 });
  await firstViewDetailsBtn.click();
  if (!page.url().includes('/properties/')) {
    await firstViewDetailsBtn.click();
  }
  await expect(nav).toBeVisible({ timeout: 10000 });
  return page.url();
}

test.describe('PropertyListingView Live Verification', () => {
  test('desktop (1920x901): Hero gallery, #sec-payment cleanup, Brochure Sections nav, Schedule Viewing, and Inquire Now work with zero errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.setViewportSize({ width: 1920, height: 901 });
    await openListingPage(page);

    // 1. Hero Gallery & Price Plinth
    const heroSection = page.locator('section[aria-label="Property Hero Gallery"]');
    await expect(heroSection).toBeVisible();
    await expect(page.getByTestId('reso-list-price')).toBeVisible();

    // No horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    // 2. #sec-payment cleanup (no Est. Monthly (from))
    await expect(page.getByText(/Est\. Monthly \(from\)/i)).toHaveCount(0);

    // 3. Brochure Sections sticky nav
    const brochureNav = page.locator('nav[aria-label="Brochure Sections"]');
    await expect(brochureNav).toBeVisible();

    const specsTab = brochureNav.getByRole('button', { name: 'Specifications' });
    await specsTab.click();
    await expect(specsTab).toHaveAttribute('aria-current', 'location');

    const locationTab = brochureNav.getByRole('button', { name: 'Location & Map' });
    await locationTab.click();
    await expect(locationTab).toHaveAttribute('aria-current', 'location');

    const agentTab = brochureNav.getByRole('button', { name: 'Agent' });
    await agentTab.click();
    await expect(agentTab).toHaveAttribute('aria-current', 'location');

    // Save button toggle
    const saveBtn = brochureNav.getByRole('button', { name: /Save property|Remove from saved properties/i });
    await saveBtn.click();

    // 4. Schedule Viewing modal
    const scheduleBtn = page.getByRole('button', { name: 'Schedule Viewing' });
    await expect(scheduleBtn).toBeVisible();
    await scheduleBtn.click();
    const scheduleDialog = page.getByRole('dialog');
    await expect(scheduleDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(scheduleDialog).toBeHidden();

    // 5. Inquire Now modal
    const inquireBtn = page.getByRole('button', { name: /Inquire Now/i });
    await expect(inquireBtn).toBeVisible();
    await inquireBtn.click();
    await expect(page.getByPlaceholder('e.g. Juan Dela Cruz')).toBeVisible();
    await expect(page.getByRole('button', { name: /Send Inquiry/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close contact dialog' }).click();
    await expect(page.getByPlaceholder('e.g. Juan Dela Cruz')).toBeHidden();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test('mobile (375x812): renders without horizontal overflow and keeps action buttons usable', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 375, height: 812 });
    await openListingPage(page);

    await expect(page.locator('section[aria-label="Property Hero Gallery"]')).toBeVisible();
    await expect(page.getByTestId('reso-list-price')).toBeVisible();
    await expect(page.getByText(/Est\. Monthly \(from\)/i)).toHaveCount(0);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    await expect(page.getByRole('button', { name: 'Schedule Viewing' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Inquire Now/i })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
