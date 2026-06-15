import { test, expect } from '@playwright/test';

test.describe('Event Registration Flow', () => {
  test.use({ baseURL: 'http://localhost:3000' });

  test('should register and cancel event successfully', async ({ page }) => {
    // Sign in as member
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('member@testclub.com');
    await page.getByLabel(/password/i).fill('password123');
    await page.getByRole('button', { name: /sign in/i }).click();

    // View events
    await page.goto('/test-club/events');
    await expect(page.getByRole('heading', { name: /events/i })).toBeVisible();

    // Register for an event
    await page.getByText('Annual Tournament').click();
    await page.getByRole('button', { name: /register/i }).click();
    
    // Confirm registration
    await page.getByRole('button', { name: /confirm registration/i }).click();

    // Verify confirmation
    await expect(page.getByText(/successfully registered/i)).toBeVisible();
    await expect(page.getByText(/status: registered/i)).toBeVisible();

    // Cancel registration
    await page.getByRole('button', { name: /cancel registration/i }).click();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();

    // Verify cancellation
    await expect(page.getByText(/successfully cancelled/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /register/i })).toBeVisible();
  });
});
