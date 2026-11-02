import { test, expect } from '@playwright/test';

test('registration form allows a valid email', async ({ page }) => {
  // Demo only: navigate to the running application before filling the form.
  // await page.goto('http://localhost:3000/register');
  await page.locator('input[id="email"]').fill('person@example.com');
  await page.locator('input[id="age"]').fill('24');
  // Additional functional assertions go here.
});
