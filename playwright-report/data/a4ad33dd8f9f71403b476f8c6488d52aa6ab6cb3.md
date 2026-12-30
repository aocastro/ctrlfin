# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> CtrlFin E2E Tests >> TC03 - Dashboard page loads
- Location: e2e/auth.spec.ts:47:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  locator('body')
Expected: visible
Received: hidden
Timeout:  10000ms

Call log:
  - Expect "toBeVisible" locator('body') with timeout 10000ms
  - waiting for locator('body')
    24 × locator resolved to <body></body>
       - unexpected value "hidden"

```

# Test source

```ts
  1   | import { test, expect, Page } from '@playwright/test';
  2   | 
  3   | const BASE_URL = 'https://ctrlfin.vercel.app';
  4   | const EMAIL = 'admin@ctrlfin.com';
  5   | const PASSWORD = 'admin123';
  6   | 
  7   | async function login(page: Page) {
  8   |   await page.goto(`${BASE_URL}/login`);
  9   |   await page.screenshot({ path: 'playwright-screenshots/01-login-page.png', fullPage: true });
  10  | 
  11  |   await page.fill('input[type="email"], input[name="email"], #email', EMAIL);
  12  |   await page.fill('input[type="password"], input[name="password"], #password', PASSWORD);
  13  |   await page.screenshot({ path: 'playwright-screenshots/02-login-filled.png', fullPage: true });
  14  | 
  15  |   await page.click('button[type="submit"], button:has-text("Entrar"), button:has-text("Login"), button:has-text("Sign in")');
  16  |   await page.waitForTimeout(3000);
  17  |   await page.screenshot({ path: 'playwright-screenshots/03-after-login.png', fullPage: true });
  18  | }
  19  | 
  20  | test.describe('CtrlFin E2E Tests', () => {
  21  |   test.beforeEach(async ({ page }) => {
  22  |     await page.setViewportSize({ width: 1280, height: 900 });
  23  |   });
  24  | 
  25  |   test('TC01 - Login page loads correctly', async ({ page }) => {
  26  |     await page.goto(`${BASE_URL}/login`);
  27  |     await page.screenshot({ path: 'playwright-screenshots/TC01-login-page.png', fullPage: true });
  28  | 
  29  |     const title = await page.title();
  30  |     console.log('Page title:', title);
  31  |     await expect(page.locator('body')).toBeVisible();
  32  |   });
  33  | 
  34  |   test('TC02 - Login with valid credentials', async ({ page }) => {
  35  |     await login(page);
  36  | 
  37  |     const url = page.url();
  38  |     console.log('URL after login:', url);
  39  | 
  40  |     const isDashboard = /dashboard|home|transactions|contas|relatorios/i.test(url);
  41  |     if (!isDashboard) {
  42  |       console.error('BUG: Login did not redirect to expected page. URL:', url);
  43  |     }
  44  |     await expect(page.locator('body')).toBeVisible();
  45  |   });
  46  | 
  47  |   test('TC03 - Dashboard page loads', async ({ page }) => {
  48  |     await login(page);
  49  |     await page.waitForTimeout(2000);
  50  |     await page.screenshot({ path: 'playwright-screenshots/TC03-dashboard.png', fullPage: true });
  51  | 
  52  |     console.log('Dashboard URL:', page.url());
> 53  |     await expect(page.locator('body')).toBeVisible();
      |                                        ^ Error: expect(locator).toBeVisible() failed
  54  |   });
  55  | 
  56  |   test('TC04 - Transactions page loads', async ({ page }) => {
  57  |     await login(page);
  58  |     await page.waitForTimeout(2000);
  59  | 
  60  |     const transactionLinks = page.locator('a:has-text("Transações"), a:has-text("Transacoes"), a:has-text("Movimentações"), a:has-text("Movimentacoes"), [href*="transactions"], [href*="transacoes"]');
  61  |     const count = await transactionLinks.count();
  62  |     console.log('Transaction links found:', count);
  63  | 
  64  |     if (count > 0) {
  65  |       await transactionLinks.first().click();
  66  |     } else {
  67  |       await page.goto(`${BASE_URL}/transactions`);
  68  |     }
  69  | 
  70  |     await page.waitForTimeout(3000);
  71  |     await page.screenshot({ path: 'playwright-screenshots/TC04-transactions.png', fullPage: true });
  72  | 
  73  |     console.log('Transactions URL:', page.url());
  74  |     await expect(page.locator('body')).toBeVisible();
  75  |   });
  76  | 
  77  |   test('TC05 - Accounts page loads', async ({ page }) => {
  78  |     await login(page);
  79  |     await page.waitForTimeout(2000);
  80  | 
  81  |     const accountLinks = page.locator('a:has-text("Contas"), a:has-text("Contas"), a:has-text("Accounts"), [href*="accounts"], [href*="contas"]');
  82  |     const count = await accountLinks.count();
  83  |     console.log('Account links found:', count);
  84  | 
  85  |     if (count > 0) {
  86  |       await accountLinks.first().click();
  87  |     } else {
  88  |       await page.goto(`${BASE_URL}/accounts`);
  89  |     }
  90  | 
  91  |     await page.waitForTimeout(3000);
  92  |     await page.screenshot({ path: 'playwright-screenshots/TC05-accounts.png', fullPage: true });
  93  | 
  94  |     console.log('Accounts URL:', page.url());
  95  |     await expect(page.locator('body')).toBeVisible();
  96  |   });
  97  | 
  98  |   test('TC06 - Reports page loads', async ({ page }) => {
  99  |     await login(page);
  100 |     await page.waitForTimeout(2000);
  101 | 
  102 |     const reportLinks = page.locator('a:has-text("Relatórios"), a:has-text("Relatorios"), a:has-text("Reports"), a:has-text("Relatório"), [href*="reports"], [href*="relatorios"]');
  103 |     const count = await reportLinks.count();
  104 |     console.log('Report links found:', count);
  105 | 
  106 |     if (count > 0) {
  107 |       await reportLinks.first().click();
  108 |     } else {
  109 |       await page.goto(`${BASE_URL}/reports`);
  110 |     }
  111 | 
  112 |     await page.waitForTimeout(3000);
  113 |     await page.screenshot({ path: 'playwright-screenshots/TC06-reports.png', fullPage: true });
  114 | 
  115 |     console.log('Reports URL:', page.url());
  116 |     await expect(page.locator('body')).toBeVisible();
  117 |   });
  118 | 
  119 |   test('TC07 - Layout: Sidebar navigation check', async ({ page }) => {
  120 |     await login(page);
  121 |     await page.waitForTimeout(2000);
  122 |     await page.screenshot({ path: 'playwright-screenshots/TC07-sidebar.png', fullPage: true });
  123 | 
  124 |     const sidebar = page.locator('nav, aside, [role="navigation"], .sidebar');
  125 |     const sidebarCount = await sidebar.count();
  126 |     console.log('Sidebar/nav elements found:', sidebarCount);
  127 | 
  128 |     await expect(page.locator('body')).toBeVisible();
  129 |   });
  130 | 
  131 |   test('TC08 - Layout: Full page responsive screenshot', async ({ page }) => {
  132 |     await login(page);
  133 |     await page.waitForTimeout(2000);
  134 | 
  135 |     await page.screenshot({ path: 'playwright-screenshots/TC08-full-page.png', fullPage: true });
  136 | 
  137 |     const body = page.locator('body');
  138 |     await expect(body).toBeVisible();
  139 |   });
  140 | 
  141 |   test('TC09 - Check for 500 errors on login', async ({ page }) => {
  142 |     const response = await page.goto(`${BASE_URL}/login`);
  143 |     const status = response?.status();
  144 |     console.log('Login page status:', status);
  145 |     await expect(status).toBe(200);
  146 |   });
  147 | 
  148 |   test('TC10 - Check for console errors', async ({ page }) => {
  149 |     const consoleErrors: string[] = [];
  150 |     page.on('console', msg => {
  151 |       if (msg.type() === 'error') {
  152 |         consoleErrors.push(msg.text());
  153 |       }
```