import { test, expect } from '@playwright/test';

test.describe('Member Lifecycle Flow', () => {
  test.use({ baseURL: 'http://localhost:3000' });

  test('should manage member lifecycle successfully', async ({ page }) => {
    // Sign in as admin (assuming a mock login or pre-seeded session)
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@testclub.com');
    await page.getByLabel(/password/i).fill('password123');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Navigate to members
    await page.goto('/test-club/members');
    await expect(page.getByRole('heading', { name: /members/i })).toBeVisible();

    // Search for member
    await page.getByPlaceholder(/search members/i).fill('John Doe');
    await expect(page.getByText('John Doe')).toBeVisible();

    // Bulk move to team
    await page.getByRole('checkbox', { name: /select john doe/i }).check();
    await page.getByRole('button', { name: /actions/i }).click();
    await page.getByRole('menuitem', { name: /move to team/i }).click();
    
    // Select team and confirm
    await page.getByLabel(/select team/i).selectOption('Varsity');
    await page.getByRole('button', { name: /confirm/i }).click();

    // Verify success
    await expect(page.getByText(/successfully moved/i)).toBeVisible();
    await expect(page.getByText('Varsity')).toBeVisible();
  });
});
