import { test, expect } from '@playwright/test';

test.describe('Billing Flow', () => {
  test.use({ baseURL: 'http://localhost:3000' });

  test('should create and pay invoice successfully', async ({ page }) => {
    // Sign in as admin
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@testclub.com');
    await page.getByLabel(/password/i).fill('password123');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Navigate to billing
    await page.goto('/test-club/billing');
    await expect(page.getByRole('heading', { name: /billing/i })).toBeVisible();

    // Create invoice
    await page.getByRole('button', { name: /create invoice/i }).click();
    await page.getByLabel(/member/i).selectOption('Jane Doe');
    await page.getByLabel(/amount/i).fill('100');
    await page.getByLabel(/description/i).fill('Monthly Dues');
    await page.getByRole('button', { name: /submit/i }).click();

    // Verify invoice created
    await expect(page.getByText(/invoice created/i)).toBeVisible();
    await expect(page.getByText('Jane Doe')).toBeVisible();
    await expect(page.getByText('$100.00')).toBeVisible();
    await expect(page.getByText('Pending')).toBeVisible();

    // Sign out admin
    await page.getByRole('button', { name: /user menu/i }).click();
    await page.getByRole('menuitem', { name: /sign out/i }).click();

    // Sign in as member
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('jane.doe@testclub.com');
    await page.getByLabel(/password/i).fill('password123');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Navigate to member billing
    await page.goto('/test-club/my-billing');
    
    // Pay invoice
    await page.getByRole('button', { name: /pay now/i }).click();
    
    // Mock checkout page
    await expect(page.getByRole('heading', { name: /checkout/i })).toBeVisible();
    await page.getByRole('button', { name: /simulate payment/i }).click();

    // Verify status
    await expect(page.getByText(/payment successful/i)).toBeVisible();
    await expect(page.getByText('Paid')).toBeVisible();
  });
});
