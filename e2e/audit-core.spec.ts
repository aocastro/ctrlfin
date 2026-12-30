import { test, expect, Page, APIRequestContext } from '@playwright/test';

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

async function ensureFamily(request: APIRequestContext): Promise<{
  familyId: string;
  families: any[];
  createdTempFamily: boolean;
}> {
  const res = await request.get(`${BASE_URL}/api/families`);
  expect(res.status(), 'GET /api/families must return 200').toBe(200);
  const families = await res.json();
  if (Array.isArray(families) && families.length > 0) {
    return { familyId: families[0].id, families, createdTempFamily: false };
  }
  const createRes = await request.post(`${BASE_URL}/api/families`, {
    data: { name: `Audit Temp Family ${Date.now()}`, description: 'Created by E2E audit' },
  });
  expect(createRes.status()).toBe(201);
  const created = await createRes.json();
  return { familyId: created.id, families: [created], createdTempFamily: true };
}

test.describe.configure({ mode: 'default' });

test.describe('CtrlFin Core Financial Features E2E Audit', () => {
  let sharedCookies: any[] = [];
  let familyId = '';
  let createdTempFamily = false;

  // Cleanup registry
  const createdAccountIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdTransactionIds: string[] = [];
  const createdBudgetIds: string[] = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await loginAsAdmin(page);
    sharedCookies = await context.cookies();
    const famInfo = await ensureFamily(page.request);
    familyId = famInfo.familyId;
    createdTempFamily = famInfo.createdTempFamily;
    console.log(`[SETUP] Logged in. Using familyId=${familyId} (temp=${createdTempFamily})`);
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
    if (createdTempFamily && familyId) {
      await page.request.delete(`${BASE_URL}/api/families/${familyId}`).catch(() => {});
    }
    await context.close();
  });

  test('1) /dashboard cards, balance, families summary, quick actions', async ({ page }) => {
    const apiResponses: Array<{ url: string; status: number; body: any }> = [];
    page.on('response', async (res) => {
      if (res.url().includes('/api/')) {
        let body: any = null;
        try {
          body = await res.json();
        } catch {
          body = null;
        }
        apiResponses.push({ url: res.url(), status: res.status(), body });
      }
    });

    // Create a temporary account with known balance to test whether /dashboard reflects real account balances
    const seedAccRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: {
        familyId,
        name: `Audit Dashboard Check ${Date.now()}`,
        type: 'CHECKING',
        balance: '1234.56',
        color: '#3B82F6',
      },
    });
    const seedAccStatus = seedAccRes.status();
    const seedAcc = seedAccStatus === 201 ? await seedAccRes.json() : null;
    if (seedAcc?.id) createdAccountIds.push(seedAcc.id);

    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    const bodyText = await page.locator('body').innerText();
    console.log('[SCENARIO 1] URL:', page.url());
    console.log('[SCENARIO 1] API responses:', JSON.stringify(apiResponses.map((r) => ({ url: r.url, status: r.status }))));

    // Check 1a: Dashboard heading and Balance Card
    expect.soft(page.url()).toContain('/dashboard');
    await expect.soft(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect.soft(page.getByText('Saldo Total')).toBeVisible();

    // Check 1b: Families summary & account balance aggregation bug check
    const famApi = apiResponses.find((r) => r.url.endsWith('/api/families'));
    const famList = Array.isArray(famApi?.body) ? famApi!.body : [];
    const totalAccountsCountFromApi = famList.reduce(
      (s: number, f: any) => s + (f._count?.accounts ?? 0),
      0
    );
    const hasAccountsArrayInFamilies = famList.some((f: any) => Array.isArray(f.accounts));

    console.log(
      `[SCENARIO 1] /api/families count=${famList.length}, _count.accounts sum=${totalAccountsCountFromApi}, hasAccountsArray=${hasAccountsArrayInFamilies}`
    );
    console.log(`[SCENARIO 1] Dashboard visible text snippet:\n${bodyText.slice(0, 600)}`);

    // Verify Saldo Total reflects the actual accounts (if accounts exist in DB)
    if (totalAccountsCountFromApi > 0) {
      expect
        .soft(
          hasAccountsArrayInFamilies,
          'BUG: /api/families does not include `accounts` array, so Dashboard totalBalance is always R$ 0,00 and family account list is empty'
        )
        .toBe(true);
      expect
        .soft(bodyText, 'Dashboard should not show R$ 0,00 when an account with R$ 1.234,56 exists')
        .not.toContain('R$ 0,00');
      expect
        .soft(bodyText, 'Dashboard should display the real account count, not 0 contas')
        .not.toContain('0 contas');
    }

    // Check 1c: Family card & Gerenciar link
    if (famList.length > 0) {
      await expect.soft(page.getByText(famList[0].name).first()).toBeVisible();
      await expect.soft(page.getByRole('link', { name: /Gerenciar/i }).first()).toBeVisible();
    }

    // Check 1d: Quick Actions links work
    const newTxLink = page.locator('main a[href="/transactions/new"]');
    const accountsLink = page.locator('main a[href="/accounts"]');
    await expect.soft(newTxLink).toBeVisible();
    await expect.soft(accountsLink).toBeVisible();
  });

  test('2) /accounts page: create account, edit account, delete account, empty/populated state', async ({ page }) => {
    const failedApiCalls: Array<{ url: string; method: string; status: number; body: string }> = [];
    page.on('response', async (res) => {
      if (res.url().includes('/api/')) {
        const status = res.status();
        if (status >= 400) {
          let txt = '';
          try {
            txt = await res.text();
          } catch {}
          failedApiCalls.push({
            url: res.url(),
            method: res.request().method(),
            status,
            body: txt,
          });
        }
      }
    });

    await page.goto(`${BASE_URL}/accounts`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Check if spinner is stuck forever (missing useEffect in accounts/page.tsx)
    const spinnerCount = await page.locator('.animate-spin').count();
    const emptyTextVisible = await page.getByText('Nenhuma conta cadastrada').isVisible().catch(() => false);
    const hasAccountCards = (await page.locator('[aria-label="Editar"]').count()) > 0;
    console.log(
      `[SCENARIO 2] Initial state after 2s: spinnerCount=${spinnerCount}, emptyTextVisible=${emptyTextVisible}, hasAccountCards=${hasAccountCards}`
    );

    expect
      .soft(
        spinnerCount,
        'BUG: /accounts page stays stuck in loading spinner on mount (missing useEffect to fetch accounts and missing familyId query param)'
      )
      .toBe(0);

    // Try opening Create Account form via UI
    const plusBtn = page.locator('button[aria-label="Nova conta"]');
    await expect.soft(plusBtn).toBeVisible();
    await plusBtn.click();

    const uniqueName = `Conta Audit UI ${Date.now()}`;
    await page.fill('input[placeholder="Ex: Conta Corrente"]', uniqueName);
    await page.selectOption('form select', 'SAVINGS');
    await page.fill('input[type="number"]', '500.00');

    const [createRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/accounts') && r.request().method() === 'POST', {
        timeout: 10000,
      }).catch(() => null),
      page.click('button[type="submit"]:has-text("Criar")'),
    ]);

    const uiCreateStatus = createRes?.status() ?? 0;
    const uiCreateBody = createRes ? await createRes.text() : 'no response';
    console.log(`[SCENARIO 2] UI Create Account POST /api/accounts => status=${uiCreateStatus}, body=${uiCreateBody}`);
    console.log('[SCENARIO 2] Failed API calls during UI flow:', JSON.stringify(failedApiCalls));

    expect
      .soft(
        uiCreateStatus,
        `BUG: UI Create Account failed (${uiCreateStatus}: ${uiCreateBody}) because form does not send familyId`
      )
      .toBe(201);

    // Also verify populated state / edit / delete if UI succeeded; if UI failed, report that Edit/Delete via UI are blocked
    const createdInUi = await page.getByText(uniqueName).isVisible().catch(() => false);
    expect.soft(createdInUi, 'Created account should appear in /accounts list').toBe(true);

    if (createdInUi) {
      await page.locator('[aria-label="Editar"]').first().click();
      await page.fill('input[placeholder="Ex: Conta Corrente"]', `${uniqueName} Editada`);
      await page.click('button[type="submit"]:has-text("Atualizar")');
      await page.waitForTimeout(1000);
      await expect.soft(page.getByText(`${uniqueName} Editada`)).toBeVisible();

      page.once('dialog', (d) => d.accept());
      await page.locator('[aria-label="Excluir"]').first().click();
      await page.waitForTimeout(1000);
      await expect.soft(page.getByText(`${uniqueName} Editada`)).not.toBeVisible();
    } else {
      console.log('[SCENARIO 2] UI Edit & Delete blocked because /accounts never loads list and UI Create fails without familyId.');
    }

    // Check API-level account CRUD directly to distinguish UI vs API bugs
    const apiListNoFam = await page.request.get(`${BASE_URL}/api/accounts`);
    const apiListWithFam = await page.request.get(`${BASE_URL}/api/accounts?familyId=${familyId}`);
    const apiCreate = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `API Acc ${Date.now()}`, type: 'CHECKING', balance: '100.00' },
    });
    let apiAccId = '';
    let apiPutStatus = 0;
    let apiDelStatus = 0;
    if (apiCreate.status() === 201) {
      const acc = await apiCreate.json();
      apiAccId = acc.id;
      const apiPut = await page.request.put(`${BASE_URL}/api/accounts/${apiAccId}`, {
        data: { name: 'API Acc Updated', balance: '250.00' },
      });
      apiPutStatus = apiPut.status();
      const apiDel = await page.request.delete(`${BASE_URL}/api/accounts/${apiAccId}`);
      apiDelStatus = apiDel.status();
    }
    console.log(
      `[SCENARIO 2 API CHECK] GET(no familyId)=${apiListNoFam.status()}, GET(with familyId)=${apiListWithFam.status()}, POST=${apiCreate.status()}, PUT=${apiPutStatus}, DELETE=${apiDelStatus}`
    );
  });

  test('3) /api/accounts/transfer endpoint', async ({ page }) => {
    const acc1Res = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `Transfer Src ${Date.now()}`, type: 'CHECKING', balance: '1000.00' },
    });
    expect(acc1Res.status()).toBe(201);
    const acc1 = await acc1Res.json();
    createdAccountIds.push(acc1.id);

    const acc2Res = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `Transfer Dst ${Date.now()}`, type: 'SAVINGS', balance: '200.00' },
    });
    expect(acc2Res.status()).toBe(201);
    const acc2 = await acc2Res.json();
    createdAccountIds.push(acc2.id);

    const transferRes = await page.request.post(`${BASE_URL}/api/accounts/transfer`, {
      data: {
        fromAccountId: acc1.id,
        toAccountId: acc2.id,
        amount: 250,
      },
    });
    const transferBody = await transferRes.text();
    console.log(`[SCENARIO 3] POST /api/accounts/transfer => status=${transferRes.status()}, body=${transferBody}`);
    expect(transferRes.status()).toBe(200);
    expect(JSON.parse(transferBody).success).toBe(true);

    // Verify balances updated
    const listRes = await page.request.get(`${BASE_URL}/api/accounts?familyId=${familyId}`);
    expect(listRes.status()).toBe(200);
    const accounts = await listRes.json();
    const updatedSrc = accounts.find((a: any) => a.id === acc1.id);
    const updatedDst = accounts.find((a: any) => a.id === acc2.id);

    console.log(
      `[SCENARIO 3] Balances after transfer 250: src=${updatedSrc?.balance} (expected 750), dst=${updatedDst?.balance} (expected 450)`
    );
    expect(Number(updatedSrc?.balance)).toBe(750);
    expect(Number(updatedDst?.balance)).toBe(450);

    // Verify transfer transaction created and clean it up
    const txRes = await page.request.get(`${BASE_URL}/api/transactions?familyId=${familyId}`);
    if (txRes.status() === 200) {
      const txs = await txRes.json();
      const transferTx = txs.find(
        (t: any) => t.accountId === acc1.id && t.description?.includes(acc2.name)
      );
      if (transferTx?.id) {
        createdTransactionIds.push(transferTx.id);
      }
      console.log(`[SCENARIO 3] Transfer transaction recorded: ${Boolean(transferTx)}`);
      expect(Boolean(transferTx)).toBe(true);
    }

    // Edge case check: negative / invalid amount or cross-family / same-account check
    const badTransfer = await page.request.post(`${BASE_URL}/api/accounts/transfer`, {
      data: { fromAccountId: acc1.id, toAccountId: 'non-existent-id', amount: 10 },
    });
    console.log(`[SCENARIO 3] Invalid target status=${badTransfer.status()}`);
    expect(badTransfer.status()).toBe(404);
  });

  test('4) /api/categories GET/POST', async ({ page }) => {
    const getNoFam = await page.request.get(`${BASE_URL}/api/categories`);
    console.log(`[SCENARIO 4] GET /api/categories (no familyId) => ${getNoFam.status()}`);
    expect(getNoFam.status()).toBe(400);

    const catName = `Audit Cat ${Date.now()}`;
    const postRes = await page.request.post(`${BASE_URL}/api/categories`, {
      data: {
        familyId,
        name: catName,
        type: 'EXPENSE',
        icon: 'shopping-cart',
        color: '#EF4444',
      },
    });
    const postBody = await postRes.text();
    console.log(`[SCENARIO 4] POST /api/categories => status=${postRes.status()}, body=${postBody}`);
    expect(postRes.status()).toBe(201);
    const createdCat = JSON.parse(postBody);
    createdCategoryIds.push(createdCat.id);

    const getRes = await page.request.get(`${BASE_URL}/api/categories?familyId=${familyId}&type=EXPENSE`);
    const getBody = await getRes.json();
    console.log(`[SCENARIO 4] GET /api/categories?familyId=${familyId}&type=EXPENSE => status=${getRes.status()}, count=${Array.isArray(getBody) ? getBody.length : 'N/A'}`);
    expect(getRes.status()).toBe(200);
    expect(Array.isArray(getBody)).toBe(true);
    expect(getBody.some((c: any) => c.id === createdCat.id && c.name === catName)).toBe(true);
  });

  test('5) /transactions page: filters (ALL/PENDING/PAID/CANCELLED), list rendering, /transactions/new form submission', async ({ page }) => {
    // Seed an account, category, and 3 transactions (PENDING, PAID, CANCELLED) via API
    const accRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `Tx Audit Acc ${Date.now()}`, type: 'CHECKING', balance: '2000.00' },
    });
    expect(accRes.status()).toBe(201);
    const acc = await accRes.json();
    createdAccountIds.push(acc.id);

    const catRes = await page.request.post(`${BASE_URL}/api/categories`, {
      data: { familyId, name: `Tx Audit Cat ${Date.now()}`, type: 'EXPENSE' },
    });
    expect(catRes.status()).toBe(201);
    const cat = await catRes.json();
    createdCategoryIds.push(cat.id);

    const todayStr = new Date().toISOString().slice(0, 10);
    const statuses = ['PENDING', 'PAID', 'CANCELLED'] as const;
    const seededTxNames: Record<string, string> = {};

    for (const st of statuses) {
      const desc = `Audit Tx ${st} ${Date.now()}`;
      seededTxNames[st] = desc;
      const res = await page.request.post(`${BASE_URL}/api/transactions`, {
        data: {
          familyId,
          accountId: acc.id,
          categoryId: cat.id,
          description: desc,
          amount: '150.00',
          type: 'EXPENSE',
          status: st,
          dueDate: todayStr,
          paidDate: st === 'PAID' ? todayStr : null,
        },
      });
      expect(res.status()).toBe(201);
      const tx = await res.json();
      createdTransactionIds.push(tx.id);
    }

    // Intercept /api/transactions calls on /transactions page
    const txApiCalls: Array<{ url: string; status: number; body: any }> = [];
    page.on('response', async (res) => {
      if (res.url().includes('/api/transactions')) {
        let body: any = null;
        try {
          body = await res.json();
        } catch {}
        txApiCalls.push({ url: res.url(), status: res.status(), body });
      }
    });

    await page.goto(`${BASE_URL}/transactions`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    // Check ALL filter
    const allCall = txApiCalls.find((c) => c.url.includes('status=ALL'));
    console.log(`[SCENARIO 5] Filter ALL API => url=${allCall?.url}, status=${allCall?.status}, isArray=${Array.isArray(allCall?.body)}, body=${JSON.stringify(allCall?.body)?.slice(0, 200)}`);
    expect.soft(allCall?.status, 'GET /api/transactions?status=ALL returns non-200 or crashes list if API treats ALL as literal status').toBe(200);
    expect.soft(Array.isArray(allCall?.body), 'Response for status=ALL must be an array').toBe(true);
    const allVisible = await page.getByText(seededTxNames.PENDING).isVisible().catch(() => false);
    expect.soft(allVisible, 'PENDING transaction should render under ALL filter').toBe(true);

    // Check PENDING, PAID, CANCELLED filter buttons
    const filterButtons = [
      { label: 'Pendentes', status: 'PENDING' },
      { label: 'Pagas', status: 'PAID' },
      { label: 'Canceladas', status: 'CANCELLED' },
    ];
    for (const fb of filterButtons) {
      await page.getByRole('button', { name: fb.label }).click();
      await page.waitForTimeout(1000);
      const call = txApiCalls.find((c) => c.url.includes(`status=${fb.status}`));
      console.log(`[SCENARIO 5] Filter ${fb.status} API => status=${call?.status}, count=${Array.isArray(call?.body) ? call?.body.length : 'N/A'}`);
      expect.soft(call?.status).toBe(200);
      const visible = await page.getByText(seededTxNames[fb.status]).isVisible().catch(() => false);
      expect.soft(visible, `Seeded ${fb.status} transaction should be visible under ${fb.label}`).toBe(true);
    }

    // Now test /transactions/new page
    await page.goto(`${BASE_URL}/transactions/new`, { waitUntil: 'networkidle' });

    const familySelectorCount = await page.locator('select[name="familyId"], [data-testid="family-select"], label:has-text("Família")').count();
    const accountSelectorCount = await page.locator('select[name="accountId"], [data-testid="account-select"], label:has-text("Conta")').count();
    const categorySelectorCount = await page.locator('select[name="categoryId"], [data-testid="category-select"], label:has-text("Categoria")').count();
    const allSelectsCount = await page.locator('select').count();

    console.log(
      `[SCENARIO 5] /transactions/new selectors => total <select> elements=${allSelectsCount}, familySelector=${familySelectorCount}, accountSelector=${accountSelectorCount}, categorySelector=${categorySelectorCount}`
    );

    expect.soft(familySelectorCount, 'BUG: /transactions/new is missing familyId selector').toBeGreaterThan(0);
    expect.soft(accountSelectorCount, 'BUG: /transactions/new is missing accountId selector').toBeGreaterThan(0);
    expect.soft(categorySelectorCount, 'BUG: /transactions/new is missing categoryId selector').toBeGreaterThan(0);

    const newTxDesc = `Audit New Form ${Date.now()}`;
    await page.fill('input[placeholder="Ex: Supermercado"]', newTxDesc);
    await page.fill('input[type="number"]', '99.90');
    await page.fill('input[type="date"]', todayStr);

    const [newTxPostRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/transactions') && r.request().method() === 'POST', {
        timeout: 10000,
      }).catch(() => null),
      page.click('button[type="submit"]:has-text("Salvar")'),
    ]);

    const newTxStatus = newTxPostRes?.status() ?? 0;
    const newTxBody = newTxPostRes ? await newTxPostRes.text() : 'no response';
    console.log(`[SCENARIO 5] /transactions/new POST /api/transactions => status=${newTxStatus}, body=${newTxBody}`);
    expect.soft(newTxStatus, `BUG: /transactions/new submission failed (${newTxStatus}: ${newTxBody})`).toBe(201);
  });

  test('6) /api/transactions/[id]/pay & /api/transactions/recurring', async ({ page }) => {
    const accRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `PayRec Acc ${Date.now()}`, type: 'CHECKING', balance: '1000.00' },
    });
    expect(accRes.status()).toBe(201);
    const acc = await accRes.json();
    createdAccountIds.push(acc.id);

    const todayStr = new Date().toISOString().slice(0, 10);
    const txDesc = `Audit Recurring Pay ${Date.now()}`;
    const createTxRes = await page.request.post(`${BASE_URL}/api/transactions`, {
      data: {
        familyId,
        accountId: acc.id,
        description: txDesc,
        amount: '120.00',
        type: 'EXPENSE',
        status: 'PENDING',
        dueDate: todayStr,
        recurrence: 'MONTHLY',
      },
    });
    expect(createTxRes.status()).toBe(201);
    const tx = await createTxRes.json();
    createdTransactionIds.push(tx.id);

    // Test recurring generation BEFORE marking as paid (recurring route looks for status: 'PENDING' & recurrence != 'NONE')
    const recRes = await page.request.post(`${BASE_URL}/api/transactions/recurring`, {
      data: { familyId },
    });
    const recBody = await recRes.text();
    console.log(`[SCENARIO 6] POST /api/transactions/recurring => status=${recRes.status()}, body=${recBody}`);
    expect.soft(recRes.status()).toBe(200);
    if (recRes.status() === 200) {
      const parsed = JSON.parse(recBody);
      expect.soft(parsed.success).toBe(true);
      expect.soft(parsed.created).toBeGreaterThanOrEqual(1);
    }

    // Cleanup any generated next-month recurring transactions
    const listTxRes = await page.request.get(`${BASE_URL}/api/transactions?familyId=${familyId}`);
    if (listTxRes.status() === 200) {
      const allTxs = await listTxRes.json();
      for (const item of allTxs) {
        if (item.description === txDesc && item.id !== tx.id) {
          createdTransactionIds.push(item.id);
        }
      }
    }

    // Test POST /api/transactions/[id]/pay
    const payRes = await page.request.post(`${BASE_URL}/api/transactions/${tx.id}/pay`);
    const payBody = await payRes.text();
    console.log(`[SCENARIO 6] POST /api/transactions/${tx.id}/pay => status=${payRes.status()}, body=${payBody}`);
    expect.soft(payRes.status()).toBe(200);
    if (payRes.status() === 200) {
      const paidTx = JSON.parse(payBody);
      expect.soft(paidTx.status).toBe('PAID');
      expect.soft(Boolean(paidTx.paidDate)).toBe(true);
    }
  });

  test('7) /api/budgets GET/POST', async ({ page }) => {
    const catRes = await page.request.post(`${BASE_URL}/api/categories`, {
      data: { familyId, name: `Budget Audit Cat ${Date.now()}`, type: 'EXPENSE' },
    });
    expect(catRes.status()).toBe(201);
    const cat = await catRes.json();
    createdCategoryIds.push(cat.id);

    const monthIso = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
    const postBudgetRes = await page.request.post(`${BASE_URL}/api/budgets`, {
      data: {
        familyId,
        categoryId: cat.id,
        amount: '800.00',
        month: monthIso,
      },
    });
    const postBudgetBody = await postBudgetRes.text();
    console.log(`[SCENARIO 7] POST /api/budgets => status=${postBudgetRes.status()}, body=${postBudgetBody}`);
    expect(postBudgetRes.status()).toBe(200);
    const postJson = JSON.parse(postBudgetBody);
    expect(postJson.budget?.id).toBeTruthy();
    if (postJson.budget?.id) createdBudgetIds.push(postJson.budget.id);

    const getBudgetsRes = await page.request.get(`${BASE_URL}/api/budgets?familyId=${familyId}&month=${monthIso}`);
    const getBudgetsBody = await getBudgetsRes.text();
    console.log(`[SCENARIO 7] GET /api/budgets => status=${getBudgetsRes.status()}, body=${getBudgetsBody.slice(0, 300)}`);
    expect(getBudgetsRes.status()).toBe(200);
    const getJson = JSON.parse(getBudgetsBody);
    expect(Array.isArray(getJson.budgets)).toBe(true);
    const found = getJson.budgets.find((b: any) => b.id === postJson.budget.id);
    expect(found).toBeTruthy();
    expect(Number(found.amount)).toBe(800);
    expect(typeof found.spent).toBe('number');
    expect(typeof found.remaining).toBe('number');
  });

  test('8) /reports page: month selector, generate report, totals, category breakdown, CSV export', async ({ page }) => {
    // Seed a PAID income, PAID expense with category for current month so report has real data
    const accRes = await page.request.post(`${BASE_URL}/api/accounts`, {
      data: { familyId, name: `Report Audit Acc ${Date.now()}`, type: 'CHECKING', balance: '5000.00' },
    });
    expect(accRes.status()).toBe(201);
    const acc = await accRes.json();
    createdAccountIds.push(acc.id);

    const catRes = await page.request.post(`${BASE_URL}/api/categories`, {
      data: { familyId, name: `Report Cat ${Date.now()}`, type: 'EXPENSE' },
    });
    expect(catRes.status()).toBe(201);
    const cat = await catRes.json();
    createdCategoryIds.push(cat.id);

    const currentMonth = new Date().toISOString().slice(0, 7);
    const txDate = `${currentMonth}-15`;

    const incRes = await page.request.post(`${BASE_URL}/api/transactions`, {
      data: {
        familyId,
        accountId: acc.id,
        description: `Report Income ${Date.now()}`,
        amount: '3000.00',
        type: 'INCOME',
        status: 'PAID',
        dueDate: txDate,
        paidDate: txDate,
      },
    });
    if (incRes.status() === 201) createdTransactionIds.push((await incRes.json()).id);

    const expRes = await page.request.post(`${BASE_URL}/api/transactions`, {
      data: {
        familyId,
        accountId: acc.id,
        categoryId: cat.id,
        description: `Report Expense ${Date.now()}`,
        amount: '450.00',
        type: 'EXPENSE',
        status: 'PAID',
        dueDate: txDate,
        paidDate: txDate,
      },
    });
    if (expRes.status() === 201) createdTransactionIds.push((await expRes.json()).id);

    const reportApiCalls: Array<{ url: string; status: number; body: any }> = [];
    page.on('response', async (res) => {
      if (res.url().includes('/api/reports/')) {
        let body: any = null;
        try {
          body = await res.json();
        } catch {}
        reportApiCalls.push({ url: res.url(), status: res.status(), body });
      }
    });

    await page.goto(`${BASE_URL}/reports`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    const initialCall = reportApiCalls[0];
    console.log(
      `[SCENARIO 8] Initial /reports API call => url=${initialCall?.url}, status=${initialCall?.status}, body=${JSON.stringify(initialCall?.body)}`
    );

    expect
      .soft(
        initialCall?.status,
        `BUG: /reports calls /api/reports/monthly without familyId (${initialCall?.status}: ${JSON.stringify(initialCall?.body)})`
      )
      .toBe(200);

    // Test month selector + Generate Report button
    const monthInput = page.locator('input[type="month"]');
    await expect.soft(monthInput).toBeVisible();
    await monthInput.fill(currentMonth);
    await page.getByRole('button', { name: 'Gerar Relatório' }).click();
    await page.waitForTimeout(1500);

    const bodyText = await page.locator('body').innerText();
    console.log(`[SCENARIO 8] Reports UI text snippet:\n${bodyText.slice(0, 600)}`);

    // Verify totals and category breakdown in UI
    expect.soft(bodyText, 'Totals Receitas should show non-zero value').toContain('Receitas');
    expect.soft(bodyText, 'Totals Despesas should show non-zero value').toContain('Despesas');
    expect.soft(bodyText, 'Category breakdown should show seeded expense category').toContain(cat.name);
    expect.soft(bodyText, 'Category breakdown must not render [object Object] or NaN').not.toMatch(/NaN|\[object Object\]/);

    // Verify CSV export button on UI
    const exportBtn = page.locator('button[aria-label="Exportar CSV"]');
    await expect.soft(exportBtn).toBeVisible();
    const isDisabled = await exportBtn.isDisabled();
    console.log(`[SCENARIO 8] UI Export CSV button disabled=${isDisabled}`);
    if (!isDisabled) {
      const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      await exportBtn.click();
      const download = await downloadPromise;
      console.log(`[SCENARIO 8] UI CSV download filename=${download?.suggestedFilename() ?? 'none'}`);
      expect.soft(download, 'Clicking Exportar CSV should trigger a CSV download with transactions').not.toBeNull();
    }

    // Also test backend APIs directly with familyId
    const apiMonthly = await page.request.get(`${BASE_URL}/api/reports/monthly?familyId=${familyId}&month=${currentMonth}`);
    const apiMonthlyJson = await apiMonthly.json();
    console.log(
      `[SCENARIO 8 API] GET /api/reports/monthly?familyId=...&month=${currentMonth} => status=${apiMonthly.status()}, totalIncome=${apiMonthlyJson.totalIncome}, totalExpense=${apiMonthlyJson.totalExpense}, byCategory=${JSON.stringify(apiMonthlyJson.byCategory)}`
    );
    expect(apiMonthly.status()).toBe(200);

    const apiExport = await page.request.get(`${BASE_URL}/api/reports/export?familyId=${familyId}&type=csv`);
    const apiExportText = await apiExport.text();
    console.log(
      `[SCENARIO 8 API] GET /api/reports/export?familyId=...&type=csv => status=${apiExport.status()}, contentType=${apiExport.headers()['content-type']}, lines=${apiExportText.split('\n').length}`
    );
    expect(apiExport.status()).toBe(200);
    expect(apiExportText).toContain('Descrição,Tipo,Valor,Status,Data,Categoria,Conta');
  });
});
