import { test, expect } from '@playwright/test';

test.describe('Onboarding Flow', () => {
  test.use({ baseURL: 'http://localhost:3000' });

  test('should complete the onboarding flow successfully', async ({ page }) => {
    // Navigate to onboarding
    await page.goto('/onboarding');

    // Step 1: Basic Info
    await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();
    await page.getByLabel(/club name/i).fill('Test Club E2E');
    await page.getByLabel(/club slug/i).fill('test-club-e2e');
    await page.getByRole('button', { name: /next/i }).click();

    // Step 2: Club Details
    await expect(page.getByRole('heading', { name: /details/i })).toBeVisible();
    await page.getByLabel(/description/i).fill('A club for testing E2E flows');
    await page.getByRole('button', { name: /next/i }).click();

    // Step 3: Settings
    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible();
    await page.getByLabel(/currency/i).selectOption('USD');
    await page.getByRole('button', { name: /next/i }).click();

    // Step 4: Review & Submit
    await expect(page.getByRole('heading', { name: /review/i })).toBeVisible();
    await expect(page.getByText('Test Club E2E')).toBeVisible();
    await page.getByRole('button', { name: /create club/i }).click();

    // Verify success page
    await expect(page).toHaveURL(/\/test-club-e2e\/dashboard/);
    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
  });
});
