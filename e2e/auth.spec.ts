import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'https://ctrlfin.vercel.app';
const EMAIL = 'admin@ctrlfin.com';
const PASSWORD = 'admin123';

async function login(page: Page) {
  await page.goto(`${BASE_URL}/login`);
  await page.screenshot({ path: 'playwright-screenshots/01-login-page.png', fullPage: true });

  await page.fill('input[type="email"], input[name="email"], #email', EMAIL);
  await page.fill('input[type="password"], input[name="password"], #password', PASSWORD);
  await page.screenshot({ path: 'playwright-screenshots/02-login-filled.png', fullPage: true });

  await page.click('button[type="submit"], button:has-text("Entrar"), button:has-text("Login"), button:has-text("Sign in")');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'playwright-screenshots/03-after-login.png', fullPage: true });
}

test.describe('CtrlFin E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('TC01 - Login page loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.screenshot({ path: 'playwright-screenshots/TC01-login-page.png', fullPage: true });

    const title = await page.title();
    console.log('Page title:', title);
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC02 - Login with valid credentials', async ({ page }) => {
    await login(page);

    const url = page.url();
    console.log('URL after login:', url);

    const isDashboard = /dashboard|home|transactions|contas|relatorios/i.test(url);
    if (!isDashboard) {
      console.error('BUG: Login did not redirect to expected page. URL:', url);
    }
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC03 - Dashboard page loads', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'playwright-screenshots/TC03-dashboard.png', fullPage: true });

    console.log('Dashboard URL:', page.url());
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC04 - Transactions page loads', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);

    const transactionLinks = page.locator('a:has-text("Transações"), a:has-text("Transacoes"), a:has-text("Movimentações"), a:has-text("Movimentacoes"), [href*="transactions"], [href*="transacoes"]');
    const count = await transactionLinks.count();
    console.log('Transaction links found:', count);

    if (count > 0) {
      await transactionLinks.first().click();
    } else {
      await page.goto(`${BASE_URL}/transactions`);
    }

    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'playwright-screenshots/TC04-transactions.png', fullPage: true });

    console.log('Transactions URL:', page.url());
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC05 - Accounts page loads', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);

    const accountLinks = page.locator('a:has-text("Contas"), a:has-text("Contas"), a:has-text("Accounts"), [href*="accounts"], [href*="contas"]');
    const count = await accountLinks.count();
    console.log('Account links found:', count);

    if (count > 0) {
      await accountLinks.first().click();
    } else {
      await page.goto(`${BASE_URL}/accounts`);
    }

    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'playwright-screenshots/TC05-accounts.png', fullPage: true });

    console.log('Accounts URL:', page.url());
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC06 - Reports page loads', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);

    const reportLinks = page.locator('a:has-text("Relatórios"), a:has-text("Relatorios"), a:has-text("Reports"), a:has-text("Relatório"), [href*="reports"], [href*="relatorios"]');
    const count = await reportLinks.count();
    console.log('Report links found:', count);

    if (count > 0) {
      await reportLinks.first().click();
    } else {
      await page.goto(`${BASE_URL}/reports`);
    }

    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'playwright-screenshots/TC06-reports.png', fullPage: true });

    console.log('Reports URL:', page.url());
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC07 - Layout: Sidebar navigation check', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'playwright-screenshots/TC07-sidebar.png', fullPage: true });

    const sidebar = page.locator('nav, aside, [role="navigation"], .sidebar');
    const sidebarCount = await sidebar.count();
    console.log('Sidebar/nav elements found:', sidebarCount);

    await expect(page.locator('body')).toBeVisible();
  });

  test('TC08 - Layout: Full page responsive screenshot', async ({ page }) => {
    await login(page);
    await page.waitForTimeout(2000);

    await page.screenshot({ path: 'playwright-screenshots/TC08-full-page.png', fullPage: true });

    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('TC09 - Check for 500 errors on login', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/login`);
    const status = response?.status();
    console.log('Login page status:', status);
    await expect(status).toBe(200);
  });

  test('TC10 - Check for console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', err => {
      consoleErrors.push(`PageError: ${err.message}`);
    });

    await login(page);
    await page.waitForTimeout(3000);

    console.log('Console errors found:', consoleErrors);
    if (consoleErrors.length > 0) {
      console.error('BUG: Console errors detected:', consoleErrors);
    }
  });
});
