import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'https://ctrlfin.vercel.app';
const EMAIL = process.env.AUDIT_EMAIL || 'admin@ctrlfin.com';
const PASSWORD = process.env.AUDIT_PASSWORD || 'admin123';

async function loginAsAdmin(page: Page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"], input[name="email"], #email', EMAIL);
  await page.fill('input[type="password"], input[name="password"], #password', PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle');
}

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

test.describe.configure({ mode: 'serial' });

test.describe('CtrlFin Phase 2 Features E2E Audit', () => {
  let sharedCookies: any[] = [];
  let tempFamilyId = '';
  let tempFamilyName = '';
  let activeUiFamilyId = '';

  const createdCategoryIds: string[] = [];
  const createdBudgetIds: string[] = [];
  const createdAccountIds: string[] = [];
  const createdTransactionIds: string[] = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginAsAdmin(page);
    sharedCookies = await context.cookies();

    // Record the first family returned by /api/families (what UI pages select by default)
    const famRes = await page.request.get(`${BASE_URL}/api/families`);
    expect(famRes.status()).toBe(200);
    const families = (await famRes.json()) as Array<{ id: string; name: string }>;
    if (Array.isArray(families) && families[0]?.id) {
      activeUiFamilyId = families[0].id;
    }

    // Create a dedicated temporary family for invite & seed-2027 tests (deleted in afterAll)
    tempFamilyName = `Phase2 E2E Temp ${Date.now()}`;
    const createFamRes = await page.request.post(`${BASE_URL}/api/families`, {
      data: { name: tempFamilyName, description: 'Temporary family for Phase 2 E2E audit' },
    });
    expect(createFamRes.status()).toBe(201);
    const createdFam = (await createFamRes.json()) as { id: string };
    tempFamilyId = createdFam.id;
    if (!activeUiFamilyId) {
      activeUiFamilyId = tempFamilyId;
    }

    console.log(`[PHASE2 SETUP] tempFamilyId=${tempFamilyId}, activeUiFamilyId=${activeUiFamilyId}`);
    await context.close();
  });

  test.beforeEach(async ({ context, page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    if (sharedCookies.length > 0) {
      await context.addCookies(sharedCookies);
    }
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    if (sharedCookies.length > 0) {
      await context.addCookies(sharedCookies);
    }
    const page = await context.newPage();

    for (const id of createdBudgetIds) {
      await page.request.delete(`${BASE_URL}/api/budgets/${id}`).catch(() => {});
    }
    for (const id of createdTransactionIds) {
      await page.request.delete(`${BASE_URL}/api/transactions/${id}`).catch(() => {});
    }
    for (const id of createdCategoryIds) {
      await page.request.delete(`${BASE_URL}/api/categories/${id}`).catch(() => {});
    }
    for (const id of createdAccountIds) {
      await page.request.delete(`${BASE_URL}/api/accounts/${id}`).catch(() => {});
    }
    if (tempFamilyId) {
      await page.request.delete(`${BASE_URL}/api/families/${tempFamilyId}`).catch(() => {});
    }

    await context.close();
  });

  test('1) /sw.js returns HTTP 200 with JavaScript content', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/sw.js`);
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType.toLowerCase()).toMatch(/javascript/);
    const body = await res.text();
    expect(body.length).toBeGreaterThan(0);
    expect(body).toMatch(/self|addEventListener/);
  });

  test('2) /forgot-password and /reset-password render HTTP 200 without redirecting to /login', async ({ browser }) => {
    const unauthContext = await browser.newContext();
    const page = await unauthContext.newPage();

    const forgotRes = await page.goto(`${BASE_URL}/forgot-password`, { waitUntil: 'networkidle' });
    expect(forgotRes?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe('/forgot-password');
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible();

    const resetRes = await page.goto(`${BASE_URL}/reset-password?token=dummy-token-check`, { waitUntil: 'networkidle' });
    expect(resetRes?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe('/reset-password');
    await expect(page.locator('input[type="password"]').first()).toBeVisible();

    await unauthContext.close();
  });

  test('3) /invite/[token] renders family name and accept button for a real invitation token', async ({ page, browser }) => {
    const inviteEmail = `phase2-invite-${Date.now()}@example.com`;
    const inviteRes = await page.request.post(`${BASE_URL}/api/families/${tempFamilyId}/invite`, {
      data: { email: inviteEmail, role: 'MEMBER' },
    });
    expect(inviteRes.status()).toBe(201);
    const inviteData = (await inviteRes.json()) as { invitation?: { token?: string } };
    const token = inviteData.invitation?.token;
    expect(token).toBeTruthy();

    const unauthContext = await browser.newContext();
    const invitePage = await unauthContext.newPage();
    const res = await invitePage.goto(`${BASE_URL}/invite/${encodeURIComponent(token!)}`, {
      waitUntil: 'networkidle',
    });
    expect(res?.status()).toBe(200);
    await expect(invitePage.getByText(tempFamilyName)).toBeVisible({ timeout: 10000 });
    await expect(invitePage.getByRole('button', { name: /Aceitar Convite/i })).toBeVisible();
    await unauthContext.close();
  });

  test('4) /categories loads, creates a category via UI, and lists it', async ({ page }) => {
    const catName = `Phase2 Cat ${Date.now()}`;

    await page.goto(`${BASE_URL}/categories`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Categorias' })).toBeVisible();

    await page.getByRole('button', { name: 'Nova categoria' }).click();
    await page.fill('input[placeholder*="Alimenta"]', catName);

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/categories') && res.request().method() === 'POST'
      ),
      page.getByRole('button', { name: 'Criar', exact: true }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    const createdCat = (await createRes.json()) as { id?: string };
    if (createdCat?.id) createdCategoryIds.push(createdCat.id);

    await expect(page.getByText(catName)).toBeVisible({ timeout: 10000 });
  });

  test('5) /budgets loads, creates/updates a monthly budget via UI, and displays progress', async ({ page }) => {
    const catName = `Phase2 BudgetCat ${Date.now()}`;
    const catRes = await page.request.post(`${BASE_URL}/api/categories`, {
      data: { familyId: activeUiFamilyId, name: catName, type: 'EXPENSE', color: '#10B981' },
    });
    expect(catRes.status()).toBe(201);
    const cat = (await catRes.json()) as { id: string };
    createdCategoryIds.push(cat.id);

    await page.goto(`${BASE_URL}/budgets`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible();

    await page.getByRole('button', { name: 'Novo orçamento' }).click();
    const form = page.locator('form');
    await form.locator('select').selectOption(cat.id);
    await form.locator('input[type="number"]').fill('1000');

    const [budgetRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/budgets') && res.request().method() === 'POST'
      ),
      form.getByRole('button', { name: 'Salvar', exact: true }).click(),
    ]);
    expect([200, 201]).toContain(budgetRes.status());
    const savedBudget = (await budgetRes.json()) as { id?: string; budget?: { id?: string } };
    const budgetId = savedBudget?.id || savedBudget?.budget?.id;
    if (budgetId) createdBudgetIds.push(budgetId);

    await expect(page.getByText(catName)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/utilizado/i).first()).toBeVisible();
  });

  test('6) /accounts Transferir transfers funds between two accounts and updates balances', async ({ page }) => {
    const stamp = Date.now();
    const srcName = `Phase2 Src ${stamp}`;
    const dstName = `Phase2 Dst ${stamp}`;

    const srcRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId: activeUiFamilyId, name: srcName, type: 'CHECKING', balance: '500.00', color: '#3B82F6' },
    });
    expect(srcRes.status()).toBe(201);
    const srcAcc = (await srcRes.json()) as { id: string };
    createdAccountIds.push(srcAcc.id);

    const dstRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId: activeUiFamilyId, name: dstName, type: 'SAVINGS', balance: '100.00', color: '#10B981' },
    });
    expect(dstRes.status()).toBe(201);
    const dstAcc = (await dstRes.json()) as { id: string };
    createdAccountIds.push(dstAcc.id);

    await page.goto(`${BASE_URL}/accounts`, { waitUntil: 'networkidle' });
    await expect(page.getByText(srcName)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(dstName)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Transferir entre contas' }).click();
    const transferForm = page.locator('form');
    const selects = transferForm.locator('select');
    await selects.nth(0).selectOption(srcAcc.id);
    await selects.nth(1).selectOption(dstAcc.id);
    await transferForm.locator('input[type="number"]').fill('150');

    const [transferRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/accounts/transfer') && res.request().method() === 'POST'
      ),
      transferForm.getByRole('button', { name: /Confirmar Transferência/i }).click(),
    ]);
    expect(transferRes.status()).toBe(200);
    await expect(page.getByText(/Transferência realizada com sucesso/i)).toBeVisible({ timeout: 10000 });

    // Verify updated balances via API
    const accListRes = await page.request.get(`${BASE_URL}/api/accounts?familyId=${encodeURIComponent(activeUiFamilyId)}`);
    expect(accListRes.status()).toBe(200);
    const accList = (await accListRes.json()) as Array<{ id: string; balance: string | number }>;
    const updatedSrc = accList.find((a) => a.id === srcAcc.id);
    const updatedDst = accList.find((a) => a.id === dstAcc.id);
    expect(Number(updatedSrc?.balance)).toBeCloseTo(350, 2);
    expect(Number(updatedDst?.balance)).toBeCloseTo(250, 2);
  });

  test('7) /transactions Pagar marks a PENDING tx as Paga, and /reports renders Recharts SVG chart', async ({ page }) => {
    const accRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId: activeUiFamilyId, name: `Phase2 PayAcc ${Date.now()}`, type: 'CHECKING', balance: '200.00', color: '#6366F1' },
    });
    expect(accRes.status()).toBe(201);
    const acc = (await accRes.json()) as { id: string };
    createdAccountIds.push(acc.id);

    const txDesc = `Phase2 PayMe ${Date.now()}`;
    const todayIso = `${getCurrentYearMonth()}-15T12:00:00.000Z`;
    const txRes = await page.request.post(`${BASE_URL}/api/transactions`, {
      data: {
        familyId: activeUiFamilyId,
        accountId: acc.id,
        description: txDesc,
        amount: '45.00',
        type: 'EXPENSE',
        status: 'PENDING',
        dueDate: todayIso,
      },
    });
    expect(txRes.status()).toBe(201);
    const tx = (await txRes.json()) as { id: string };
    createdTransactionIds.push(tx.id);

    await page.goto(`${BASE_URL}/transactions`, { waitUntil: 'networkidle' });
    const txCard = page.locator('div.rounded-2xl').filter({ hasText: txDesc }).first();
    await expect(txCard).toBeVisible({ timeout: 10000 });

    const [payRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/transactions/${tx.id}/pay`) && res.request().method() === 'POST'
      ),
      txCard.getByRole('button', { name: 'Pagar' }).click(),
    ]);
    expect(payRes.status()).toBe(200);
    await expect(txCard.getByText('Paga', { exact: true })).toBeVisible({ timeout: 10000 });

    // /reports renders Recharts SVG chart
    await page.goto(`${BASE_URL}/reports`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Relatórios' })).toBeVisible();
    await expect(page.getByText('Comparativo Receitas vs Despesas')).toBeVisible();
    await expect(page.locator('.recharts-wrapper svg').first()).toBeVisible({ timeout: 10000 });
  });

  test('8) POST /api/families/seed-2027 creates 228 entries and is idempotent (0 on second call)', async ({ page }) => {
    const firstRes = await page.request.post(`${BASE_URL}/api/families/seed-2027`, {
      data: { familyId: tempFamilyId },
    });
    expect(firstRes.status()).toBe(200);
    const firstData = (await firstRes.json()) as { success?: boolean; createdCount?: number };
    expect(firstData.success).toBe(true);
    expect(firstData.createdCount).toBe(228);

    const secondRes = await page.request.post(`${BASE_URL}/api/families/seed-2027`, {
      data: { familyId: tempFamilyId },
    });
    expect(secondRes.status()).toBe(200);
    const secondData = (await secondRes.json()) as { success?: boolean; createdCount?: number };
    expect(secondData.success).toBe(true);
    expect(secondData.createdCount).toBe(0);
  });
});
