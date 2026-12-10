import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:5173';

test.describe('Broker Create Listings — Map Location Functionality Flow', () => {
  test.beforeEach(async ({ page }) => {
    page.on('dialog', async (dialog) => {
      await dialog.accept().catch(() => {});
    });

    const loginRes = await page.request.post('http://localhost:5000/api/auth/login', {
      data: {
        email: 'broker@pt.com',
        password: 'brokerPassword123!',
      },
    });
    const json = await loginRes.json();
    const token = json?.data?.token;
    const user = json?.data?.user;
    await page.addInitScript(
      ({ token, user }) => {
        if (token) localStorage.setItem('cp_auth_token', token);
        if (user) localStorage.setItem('cp_user', JSON.stringify(user));
      },
      { token, user }
    );
  });

  test('navigates to Step 2 Location and verifies Map Location controls and coordinates', async ({ page }) => {
    await page.goto(`${BASE_URL}/broker/properties/create`);
    await page.waitForLoadState('networkidle');

    const step2Indicator = page.getByRole('button', { name: /Location/i }).first();
    await expect(step2Indicator).toBeVisible({ timeout: 10000 });
    await step2Indicator.click();

    await expect(page.getByText('Map Location')).toBeVisible();
    await expect(page.getByPlaceholder(/Search Google Maps by street/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Find on Map/i })).toBeVisible();

    const latInput = page.getByLabel('Latitude');
    const lngInput = page.getByLabel('Longitude');
    await expect(latInput).toBeVisible();
    await expect(lngInput).toBeVisible();

    await latInput.fill('14.5521000');
    await lngInput.fill('121.0205000');
    await expect(page.getByText('Pin Set')).toBeVisible();
  });

  test('toggles Public Map Visibility between Exact Pin and Approximate Area', async ({ page }) => {
    await page.goto(`${BASE_URL}/broker/properties/create`);
    await page.waitForLoadState('networkidle');

    const step2Indicator = page.getByRole('button', { name: /Location/i }).first();
    await step2Indicator.click();

    await expect(page.getByText('Exact Pin').first()).toBeVisible();
    const generalAreaBtn = page.getByRole('button', { name: /Approximate|General Area/i }).first();
    if (await generalAreaBtn.isVisible().catch(() => false)) {
      await generalAreaBtn.click();
      await expect(page.getByText('Approximate Area (250m)').first()).toBeVisible();
    }
  });
});
