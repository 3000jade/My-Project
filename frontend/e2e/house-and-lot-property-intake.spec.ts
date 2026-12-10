import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:5173';

test.describe('House and Lot Property Listing Creation & Database Verification', () => {
  test.setTimeout(120000);

  let brokerToken: string = '';

  test.beforeEach(async ({ page }) => {
    page.on('dialog', async dialog => {
      await dialog.accept().catch(() => {});
    });

    const res = await page.request.post('http://localhost:5000/api/auth/login', {
      data: {
        email: 'broker@pt.com',
        password: 'brokerPassword123!',
      },
    });
    const body = await res.json();
    brokerToken = body?.data?.token || body?.token;
    const brokerUser = body?.data?.user || body?.user;
    expect(brokerToken).toBeTruthy();

    await page.addInitScript(
      ({ authToken, authUser }) => {
        window.localStorage.setItem('cp_auth_token', authToken);
        if (authUser) {
          window.localStorage.setItem('cp_user', JSON.stringify(authUser));
        }
      },
      { authToken: brokerToken, authUser: brokerUser }
    );
  });

  test('creates house and lot property listing and verifies data reaches database', async ({ page }) => {
    // 1. Navigate to House & Lot intake studio
    await page.goto(`${BASE_URL}/broker/properties/new?type=houseAndLot`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    // 2. Step 1: Details & Price (5-step wizard)
    await expect(page.getByText(/Step 1 of 5/i).first()).toBeVisible({ timeout: 10000 });

    const titleInput = page.getByLabel(/Listing Title/i);
    await expect(titleInput).toBeVisible();
    await titleInput.fill('Modern Scandinavian House and Lot in Ayala Alabang');

    const priceInput = page.getByLabel(/Selling Price/i);
    await expect(priceInput).toBeVisible();
    await priceInput.fill('45000000');

    // 3. Step 2: Location
    await page.getByRole('button', { name: /Location/i }).first().click();
    await expect(page.getByText(/Step 2 of 5/i).first()).toBeVisible({ timeout: 5000 });

    const bgcBtn = page.getByRole('button', { name: 'BGC, Taguig' });
    if (await bgcBtn.isVisible().catch(() => false)) {
      await bgcBtn.click();
    }

    // 4. Step 3: Specs & Features
    await page.getByRole('button', { name: /Specs & Features/i }).first().click();
    await expect(page.getByText(/Step 3 of 5/i).first()).toBeVisible({ timeout: 5000 });

    // 5. Step 4: Photos & Floor Plan -> Step 5: Review & Publish
    await page.getByRole('button', { name: /Photos & Floor Plan/i }).first().click();
    await expect(page.getByText(/Step 4 of 5/i).first()).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: /Review & Publish/i }).first().click();
    await expect(page.getByText(/Step 5 of 5/i).first()).toBeVisible({ timeout: 5000 });

    // 6. Save Draft & Intercept API Response
    const saveDraftBtn = page.getByRole('button', { name: /Save Draft/i });
    await expect(saveDraftBtn).toBeVisible();

    const responsePromise = page.waitForResponse(
      response => response.url().includes('/api/properties') && response.request().method() === 'POST',
      { timeout: 15000 }
    );

    await saveDraftBtn.click();

    const apiResponse = await responsePromise;
    expect(apiResponse.status()).toBe(201);

    const resJson = await apiResponse.json();
    expect(resJson.success).toBe(true);
    const propertyId = resJson.data?.id || resJson.data?.listingId || resJson.data?.listingKey;
    expect(propertyId).toBeTruthy();

    // 7. Direct Database Reach Verification + Cleanup
    const dbQueryRes = await page.request.get(`http://localhost:5000/api/properties/${propertyId}`, {
      headers: { Authorization: `Bearer ${brokerToken}` },
    });
    expect(dbQueryRes.status()).toBe(200);
    const dbRecordJson = await dbQueryRes.json();
    expect(dbRecordJson.data?.title).toBe('Modern Scandinavian House and Lot in Ayala Alabang');
    expect(Number(dbRecordJson.data?.price)).toBe(45000000);

    await page.request.delete(`http://localhost:5000/api/properties/${propertyId}`, {
      headers: { Authorization: `Bearer ${brokerToken}` },
    });
  });
});
