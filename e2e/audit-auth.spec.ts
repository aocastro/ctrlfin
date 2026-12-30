import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'https://ctrlfin.vercel.app';
const ADMIN_EMAIL = 'admin@ctrlfin.com';
const ADMIN_PASSWORD = 'admin123';

const TIMESTAMP = Date.now();
const TEST_USER_NAME = `Audit User ${TIMESTAMP}`;
const TEST_USER_EMAIL = `audit.user.${TIMESTAMP}@ctrlfin-test.com`;
const TEST_USER_PASSWORD = 'AuditPassword123!';
const INVITEE_EMAIL = `audit.invitee.${TIMESTAMP}@ctrlfin-test.com`;
const TEST_FAMILY_NAME = `Audit Family ${TIMESTAMP}`;

async function loginViaUI(page: Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
}

test.describe.configure({ mode: 'default' });

test.describe('CtrlFin Full Auth, Multi-Tenancy, Families, Invitations & Admin Audit', () => {
  let inviteTokenFromApi: string | null = null;
  let createdFamilyId: string | null = null;

  test.afterAll(async ({ browser }) => {
    if (!createdFamilyId) return;
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await loginViaUI(page, ADMIN_EMAIL, ADMIN_PASSWORD);
      await page.waitForURL('**/dashboard', { timeout: 15000 });
      await page.evaluate(async (fId) => {
        await fetch(`/api/families/${fId}`, { method: 'DELETE' });
      }, createdFamilyId);
      createdFamilyId = null;
    } catch {
      // ignore cleanup error
    } finally {
      await context.close();
    }
  });

  test('1) /login page & OAuth buttons (Google / GitHub / Apple)', async ({ page, request }) => {
    const res = await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toContainText(/Entrar/i);
    await expect(page.locator('a[href="/register"]')).toBeVisible();

    const providersRes = await request.get(`${BASE_URL}/api/auth/providers`);
    expect(providersRes.status()).toBe(200);
    const providers = await providersRes.json();
    console.log('[AUDIT-1] /api/auth/providers keys:', Object.keys(providers));

    const googleBtn = page.locator('button:has-text("Google")');
    const githubBtn = page.locator('button:has-text("GitHub")');
    const appleBtn = page.locator('button:has-text("Apple")');

    const hasGoogleBtn = (await googleBtn.count()) > 0;
    const hasGithubBtn = (await githubBtn.count()) > 0;
    const hasAppleBtn = (await appleBtn.count()) > 0;
    console.log(`[AUDIT-1] OAuth UI buttons -> Google: ${hasGoogleBtn}, GitHub: ${hasGithubBtn}, Apple: ${hasAppleBtn}`);

    let googleUrl = '';
    if (hasGoogleBtn) {
      await googleBtn.click();
      await page.waitForTimeout(2500);
      googleUrl = page.url();
      console.log('[AUDIT-1] Google OAuth redirect URL:', googleUrl);
    }

    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    let githubUrl = '';
    if (hasGithubBtn) {
      await page.locator('button:has-text("GitHub")').click();
      await page.waitForTimeout(2500);
      githubUrl = page.url();
      console.log('[AUDIT-1] GitHub OAuth redirect URL:', githubUrl);
    }

    // Check Apple OAuth endpoint directly too
    const csrfRes = await request.get(`${BASE_URL}/api/auth/csrf`);
    const { csrfToken } = await csrfRes.json();
    const applePostRes = await request.post(`${BASE_URL}/api/auth/signin/apple`, {
      form: { csrfToken, callbackUrl: '/dashboard' },
      maxRedirects: 0,
    });
    console.log('[AUDIT-1] POST /api/auth/signin/apple status:', applePostRes.status(), 'location:', applePostRes.headers()['location']);

    expect.soft(hasGoogleBtn, 'Google OAuth button should be visible').toBe(true);
    expect.soft(hasGithubBtn, 'GitHub OAuth button should be visible').toBe(true);
    expect.soft(hasAppleBtn, 'Apple OAuth button missing on /login despite apple in /api/auth/providers').toBe(true);
    expect.soft(googleUrl.includes('your-google-oauth-client-id'), 'Google OAuth uses placeholder client_id').toBe(false);
    expect.soft(githubUrl.includes('your-github-oauth-client-id'), 'GitHub OAuth uses placeholder client_id').toBe(false);
  });

  test('2) Invalid login error message', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, 'wrong-password-audit-123');
    await page.waitForTimeout(3000);

    const currentUrl = page.url();
    console.log('[AUDIT-2] URL after invalid login:', currentUrl);
    expect(currentUrl).toContain('/login');

    const bodyText = (await page.locator('body').innerText()).trim();
    const hasErrorText = /inválid|incorret|erro|falha|credentials|não encontrad/i.test(bodyText);
    console.log('[AUDIT-2] Visible error message found in body:', hasErrorText, '| body snippet:', bodyText.replace(/\s+/g, ' '));

    expect(hasErrorText, 'Invalid login must display a non-empty error message on /login').toBe(true);
  });

  test('3) Valid login (admin@ctrlfin.com/admin123) redirect to /dashboard', async ({ page }) => {
    const consoleErrors: string[] = [];
    const server500s: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 500) server500s.push(`${res.status()} ${res.url()}`);
    });

    await loginViaUI(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    expect(page.url()).toBe(`${BASE_URL}/dashboard`);
    await page.waitForTimeout(2000);

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.trim().length).toBeGreaterThan(0);

    const sessionData = await page.evaluate(async () => {
      const [sess, me] = await Promise.all([
        fetch('/api/auth/session').then(async (r) => ({ status: r.status, body: await r.json() })),
        fetch('/api/users/me').then(async (r) => ({ status: r.status, body: await r.json() })),
      ]);
      return { sessionStatus: sess.status, session: sess.body, meStatus: me.status, me: me.body };
    });

    console.log('[AUDIT-3] Session:', JSON.stringify(sessionData.session));
    console.log('[AUDIT-3] /api/users/me:', sessionData.meStatus, JSON.stringify(sessionData.me));
    console.log('[AUDIT-3] 500 responses:', server500s, '| Console errors:', consoleErrors);

    expect(sessionData.sessionStatus).toBe(200);
    expect(sessionData.session?.user?.email).toBe(ADMIN_EMAIL);
    expect(sessionData.session?.user?.role).toBe('ADMIN');
    expect(sessionData.meStatus).toBe(200);
    expect(server500s).toEqual([]);
  });

  test('4) /register new user flow', async ({ page, request }) => {
    const res = await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    const inputs = page.locator('form input');
    expect(await inputs.count()).toBe(4);

    // Client-side password mismatch check
    await inputs.nth(0).fill(TEST_USER_NAME);
    await inputs.nth(1).fill(TEST_USER_EMAIL);
    await inputs.nth(2).fill(TEST_USER_PASSWORD);
    await inputs.nth(3).fill('DifferentPassword123!');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=As senhas não coincidem')).toBeVisible();

    // Valid registration
    await inputs.nth(3).fill(TEST_USER_PASSWORD);
    const [registerRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/auth/register') && r.request().method() === 'POST'),
      page.locator('button[type="submit"]').click(),
    ]);
    expect(registerRes.status()).toBe(201);
    const registerBody = await registerRes.json();
    console.log('[AUDIT-4] Registered user:', registerBody);
    expect(registerBody.email).toBe(TEST_USER_EMAIL);

    await page.waitForURL('**/login', { timeout: 10000 });
    expect(page.url()).toContain('/login');

    // Duplicate email rejected
    const dupRes = await request.post(`${BASE_URL}/api/auth/register`, {
      data: { name: TEST_USER_NAME, email: TEST_USER_EMAIL, password: TEST_USER_PASSWORD },
    });
    expect(dupRes.status()).toBe(400);

    // New user can log in and reach /dashboard
    await loginViaUI(page, TEST_USER_EMAIL, TEST_USER_PASSWORD);
    await page.waitForURL('**/dashboard', { timeout: 15000 });
    expect(page.url()).toBe(`${BASE_URL}/dashboard`);
  });

  test('5) Route protection & Multi-tenancy isolation', async ({ browser }) => {
    // 5A: Unauthenticated redirects
    const unauthContext = await browser.newContext();
    const unauthPage = await unauthContext.newPage();

    const routesToCheck = ['/dashboard', '/family', '/admin', '/users', '/families', '/accounts', '/transactions', '/reports', '/profile'];
    const unauthResults: Record<string, { finalUrl: string; redirectedToLogin: boolean }> = {};

    for (const route of routesToCheck) {
      await unauthPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      const finalUrl = unauthPage.url();
      unauthResults[route] = {
        finalUrl,
        redirectedToLogin: finalUrl.includes('/login'),
      };
    }
    console.log('[AUDIT-5] Unauthenticated route checks:', JSON.stringify(unauthResults, null, 2));
    await unauthContext.close();

    // 5B: Non-admin USER accessing admin routes + multi-tenancy cross-family API checks
    // First get an admin family ID using admin session
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginViaUI(adminPage, ADMIN_EMAIL, ADMIN_PASSWORD);
    await adminPage.waitForURL('**/dashboard', { timeout: 15000 });
    const adminFamilies = await adminPage.evaluate(async () => {
      const r = await fetch('/api/families');
      return r.json();
    });
    const demoFamily = Array.isArray(adminFamilies)
      ? adminFamilies.find((f: any) => f.name === 'Família Demo') || adminFamilies[0]
      : null;
    const adminFamilyId = demoFamily?.id || null;
    await adminContext.close();

    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();
    await loginViaUI(userPage, TEST_USER_EMAIL, TEST_USER_PASSWORD);
    await userPage.waitForURL('**/dashboard', { timeout: 15000 });

    const roleResults: Record<string, { finalUrl: string; blocked: boolean }> = {};
    for (const route of ['/admin', '/users', '/families']) {
      await userPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      const finalUrl = userPage.url();
      roleResults[route] = {
        finalUrl,
        blocked: !finalUrl.endsWith(route),
      };
    }
    console.log('[AUDIT-5] Non-admin USER access to admin routes:', JSON.stringify(roleResults, null, 2));

    // Cross-tenant API isolation checks
    let crossTenantResults: Record<string, number> = {};
    let crossTenantTxCount = 0;
    if (adminFamilyId) {
      const apiAudit = await userPage.evaluate(async (fId) => {
        const [getFam, putFam, delFam, inviteFam, getAcc, getTxRes] = await Promise.all([
          fetch(`/api/families/${fId}`).then((r) => r.status),
          fetch(`/api/families/${fId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Hacked' }) }).then((r) => r.status),
          fetch(`/api/families/${fId}`, { method: 'DELETE' }).then((r) => r.status),
          fetch(`/api/families/${fId}/invite`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x@x.com', role: 'MEMBER' }) }).then((r) => r.status),
          fetch(`/api/accounts?familyId=${fId}`).then((r) => r.status),
          fetch(`/api/transactions?familyId=${fId}`).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) })),
        ]);
        return {
          statuses: { getFam, putFam, delFam, inviteFam, getAcc, getTx: getTxRes.status },
          txCount: Array.isArray(getTxRes.body) ? getTxRes.body.length : -1,
        };
      }, adminFamilyId);
      crossTenantResults = apiAudit.statuses;
      crossTenantTxCount = apiAudit.txCount;
      console.log('[AUDIT-5] Cross-tenant API checks against adminFamilyId', adminFamilyId, ':', JSON.stringify(crossTenantResults), 'leaked tx count:', crossTenantTxCount);
    }
    await userContext.close();

    expect.soft(unauthResults['/dashboard'].redirectedToLogin, '/dashboard must redirect unauthenticated users to /login').toBe(true);
    expect.soft(unauthResults['/admin'].redirectedToLogin, '/admin must redirect unauthenticated users to /login').toBe(true);
    expect.soft(unauthResults['/family'].redirectedToLogin, '/family must redirect unauthenticated users to /login').toBe(true);
    expect.soft(unauthResults['/users'].redirectedToLogin, '/users must redirect unauthenticated users to /login').toBe(true);
    expect.soft(unauthResults['/families'].redirectedToLogin, '/families must redirect unauthenticated users to /login').toBe(true);
    expect.soft(roleResults['/admin'].blocked, 'Non-admin USER must be blocked from /admin').toBe(true);
    expect.soft(roleResults['/users'].blocked, 'Non-admin USER must be blocked from /users').toBe(true);
    expect.soft(roleResults['/families'].blocked, 'Non-admin USER must be blocked from /families').toBe(true);
    if (adminFamilyId) {
      expect.soft(crossTenantResults.getFam, 'Cross-tenant GET /api/families/[id] must return 404/403').toBeGreaterThanOrEqual(400);
      expect.soft(crossTenantResults.putFam, 'Cross-tenant PUT /api/families/[id] must return 403').toBe(403);
      expect.soft(crossTenantResults.delFam, 'Cross-tenant DELETE /api/families/[id] must return 403').toBe(403);
      expect.soft(crossTenantResults.inviteFam, 'Cross-tenant POST /api/families/[id]/invite must return 403').toBe(403);
      expect.soft(crossTenantResults.getAcc, 'Cross-tenant GET /api/accounts?familyId= must return 403').toBe(403);
      expect.soft(crossTenantResults.getTx, 'IDOR: Cross-tenant GET /api/transactions?familyId= must return 403, not 200').toBe(403);
    }
  });

  test('6) /family page: create family, list members, invite member API/UI, delete family', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    // Clean up any leftover Audit Family from earlier runs
    await page.evaluate(async () => {
      const r = await fetch('/api/families');
      const fams = await r.json();
      if (Array.isArray(fams)) {
        for (const f of fams) {
          if (typeof f.name === 'string' && f.name.startsWith('Audit Family ')) {
            await fetch(`/api/families/${f.id}`, { method: 'DELETE' });
          }
        }
      }
    });

    await page.goto(`${BASE_URL}/family`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Famílias');

    // 6A: Create family via UI
    await page.locator('button[aria-label="Nova família"]').click();
    await page.locator('input[placeholder="Nome da família"]').fill(TEST_FAMILY_NAME);
    await page.locator('textarea[placeholder="Descrição (opcional)"]').fill('Família criada no audit E2E');

    const [createRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/families') && r.request().method() === 'POST'),
      page.locator('button:has-text("Criar Família")').click(),
    ]);
    expect(createRes.status()).toBe(201);
    const createdFamily = await createRes.json();
    createdFamilyId = createdFamily.id;

    // 6B: List members & check role label
    const familyCard = page.locator('div.rounded-2xl', { hasText: TEST_FAMILY_NAME }).first();
    await expect(familyCard).toBeVisible();
    await expect(familyCard).toContainText('Membros (1)');
    const roleLabel = (await familyCard.locator('p.text-\\[11px\\]').first().innerText()).trim();
    console.log('[AUDIT-6] Creator displayed role in UI:', roleLabel, '| API role:', createdFamily.members[0]?.role);

    const dialogs: string[] = [];
    page.on('dialog', async (dialog) => {
      dialogs.push(`${dialog.type()}: ${dialog.message()}`);
      await dialog.accept();
    });

    // 6C: Invite EXISTING user via UI (tests Prisma bug: userId field passed to Invitation.create)
    const inviteInput = familyCard.locator('input[placeholder="Convidar por e-mail"]');
    await inviteInput.fill(TEST_USER_EMAIL);
    const [inviteExistingRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes(`/api/families/${createdFamilyId}/invite`) && r.request().method() === 'POST'),
      familyCard.locator('button:has-text("Convidar")').click(),
    ]);
    const existingInviteStatus = inviteExistingRes.status();
    const existingInviteBody = await inviteExistingRes.text();
    console.log('[AUDIT-6] Invite EXISTING user API:', existingInviteStatus, existingInviteBody, '| UI dialogs:', dialogs);

    // 6D: Invite NEW (unregistered) email via UI (does not pass userId, succeeds 201 and returns token)
    await inviteInput.fill(INVITEE_EMAIL);
    const [inviteNewRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes(`/api/families/${createdFamilyId}/invite`) && r.request().method() === 'POST'),
      familyCard.locator('button:has-text("Convidar")').click(),
    ]);
    const newInviteStatus = inviteNewRes.status();
    const newInviteJson = await inviteNewRes.json().catch(() => ({}));
    inviteTokenFromApi = newInviteJson?.invitation?.token ?? null;
    console.log('[AUDIT-6] Invite NEW email API:', newInviteStatus, 'token present:', !!inviteTokenFromApi);

    // 6E: Check remove member route mismatch (/api/families/[id]/members vs /api/families/members)
    const removeRouteCheck = await page.evaluate(async (fId) => {
      const r1 = await fetch(`/api/families/${fId}/members`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: 'nonexistent' }),
      });
      const r2 = await fetch(`/api/families/members`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: 'nonexistent' }),
      });
      return { nestedRouteStatus: r1.status, flatRouteStatus: r2.status };
    }, createdFamilyId);
    console.log('[AUDIT-6] Remove member route check:', JSON.stringify(removeRouteCheck));

    // 6F: Delete family via UI on a second quick family so createdFamilyId (and its inviteTokenFromApi) survives for Test 7
    const deleteFamilyName = `Audit Delete Family ${TIMESTAMP}`;
    await page.locator('button[aria-label="Nova família"]').click();
    await page.locator('input[placeholder="Nome da família"]').fill(deleteFamilyName);
    const [createDelFamRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/families') && r.request().method() === 'POST'),
      page.locator('button:has-text("Criar Família")').click(),
    ]);
    expect(createDelFamRes.status()).toBe(201);
    const createdDelFam = await createDelFamRes.json();
    const deleteFamilyCard = page.locator('div.rounded-2xl', { hasText: deleteFamilyName }).first();
    await expect(deleteFamilyCard).toBeVisible();

    const [deleteRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes(`/api/families/${createdDelFam.id}`) && r.request().method() === 'DELETE'),
      deleteFamilyCard.locator('button[aria-label="Excluir família"]').click(),
    ]);
    expect(deleteRes.status()).toBe(200);
    await expect(page.locator('div.rounded-2xl', { hasText: deleteFamilyName })).toHaveCount(0);
    console.log('[AUDIT-6] Delete family via UI succeeded (200)');

    expect.soft(roleLabel, 'Family creator (FAMILY_ADMIN) should display as Administrador in UI').toBe('Administrador');
    expect.soft(existingInviteStatus, 'Inviting an existing registered user must return 201, not 500').toBe(201);
    expect.soft(newInviteStatus, 'Inviting a new email must return 201').toBe(201);
    expect.soft(removeRouteCheck.nestedRouteStatus, 'UI calls DELETE /api/families/[id]/members which currently 404s').not.toBe(404);
  });

  test('7) /api/invite/accept & forgot-password / reset-password endpoints', async ({ browser, request }) => {
    // 7A: Invalid/missing token validation
    const noTokenRes = await request.get(`${BASE_URL}/api/invite/accept`);
    expect(noTokenRes.status()).toBe(400);

    const invalidGetRes = await request.get(`${BASE_URL}/api/invite/accept?token=invalid-audit-token`);
    expect(invalidGetRes.status()).toBe(404);

    const invalidPostRes = await request.post(`${BASE_URL}/api/invite/accept`, {
      data: { token: 'invalid-audit-token' },
    });
    expect(invalidPostRes.status()).toBe(400);

    // 7B: Valid invite token inspection & acceptance (if invite creation succeeded in step 6)
    expect.soft(inviteTokenFromApi, 'Invite token from step 6 blocked because POST /api/families/[id]/invite returns 500').toBeTruthy();

    if (inviteTokenFromApi) {
      const validGetRes = await request.get(`${BASE_URL}/api/invite/accept?token=${inviteTokenFromApi}`);
      expect(validGetRes.status()).toBe(200);
      const validGetJson = await validGetRes.json();
      console.log('[AUDIT-7] GET /api/invite/accept valid token:', JSON.stringify(validGetJson));
      expect(validGetJson.invitation.email).toBe(INVITEE_EMAIL);

      const unauthPostRes = await request.post(`${BASE_URL}/api/invite/accept`, {
        data: { token: inviteTokenFromApi },
      });
      expect(unauthPostRes.status()).toBe(200);
      const unauthPostJson = await unauthPostRes.json();
      console.log('[AUDIT-7] Unauthenticated POST /api/invite/accept:', JSON.stringify(unauthPostJson));

      const userContext = await browser.newContext();
      const userPage = await userContext.newPage();
      await loginViaUI(userPage, TEST_USER_EMAIL, TEST_USER_PASSWORD);
      await userPage.waitForURL('**/dashboard', { timeout: 15000 });

      const acceptResult = await userPage.evaluate(async (token) => {
        const r = await fetch('/api/invite/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        return { status: r.status, body: await r.json() };
      }, inviteTokenFromApi);
      console.log('[AUDIT-7] Authenticated POST /api/invite/accept:', JSON.stringify(acceptResult));
      expect(acceptResult.status).toBe(200);
      await userContext.close();
    }

    // 7C: forgot-password & reset-password endpoints
    const forgotMissingRes = await request.post(`${BASE_URL}/api/auth/forgot-password`, {
      data: { email: `missing.${TIMESTAMP}@ctrlfin-test.com` },
    });
    console.log('[AUDIT-7] forgot-password (unknown email):', forgotMissingRes.status(), await forgotMissingRes.text());

    const forgotValidRes = await request.post(`${BASE_URL}/api/auth/forgot-password`, {
      data: { email: ADMIN_EMAIL },
    });
    const forgotValidBody = await forgotValidRes.json();
    console.log('[AUDIT-7] forgot-password (known email):', forgotValidRes.status(), JSON.stringify(forgotValidBody));
    expect(forgotValidRes.status()).toBe(200);

    const resetInvalidRes = await request.post(`${BASE_URL}/api/auth/reset-password`, {
      data: { token: 'completely-fake-invalid-token', password: 'NewPassword123!' },
    });
    const resetInvalidBody = await resetInvalidRes.text();
    console.log('[AUDIT-7] reset-password (fake token):', resetInvalidRes.status(), resetInvalidBody);

    expect.soft(resetInvalidRes.status(), 'POST /api/auth/reset-password must reject invalid tokens instead of returning 200 stub').toBeGreaterThanOrEqual(400);
    expect.soft(forgotMissingRes.status(), 'forgot-password reveals user existence via 404 vs 200 enumeration').toBe(200);
  });

  test('8) /admin, /users, /families pages (as authenticated ADMIN)', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    const adminRes = await page.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
    expect(adminRes?.status()).toBe(200);
    expect(page.url()).toBe(`${BASE_URL}/admin`);
    const adminText = await page.locator('body').innerText();
    const adminHeaderCount = await page.locator('header').count();
    console.log('[AUDIT-8] /admin headers:', adminHeaderCount, '| text:', adminText.replace(/\s+/g, ' ').trim());

    const usersRes = await page.goto(`${BASE_URL}/users`, { waitUntil: 'networkidle' });
    expect(usersRes?.status()).toBe(200);
    expect(page.url()).toBe(`${BASE_URL}/users`);
    const usersText = await page.locator('body').innerText();
    const usersHeaderCount = await page.locator('header').count();
    console.log('[AUDIT-8] /users headers:', usersHeaderCount, '| text:', usersText.replace(/\s+/g, ' ').trim());

    const familiesRes = await page.goto(`${BASE_URL}/families`, { waitUntil: 'networkidle' });
    expect(familiesRes?.status()).toBe(200);
    expect(page.url()).toBe(`${BASE_URL}/families`);
    const familiesText = await page.locator('body').innerText();
    const familiesHeaderCount = await page.locator('header').count();
    console.log('[AUDIT-8] /families headers:', familiesHeaderCount, '| text:', familiesText.replace(/\s+/g, ' ').trim());

    const isAdminStub = adminText.includes('--');
    const isUsersStub = /em breve/i.test(usersText);
    const isFamiliesStub = /em breve/i.test(familiesText);

    expect.soft(isAdminStub, '/admin displays "--" stub placeholders instead of real metrics').toBe(false);
    expect.soft(isUsersStub, '/users displays "Lista de usuários em breve" stub').toBe(false);
    expect.soft(isFamiliesStub, '/families displays "Lista de famílias em breve" stub').toBe(false);
    expect.soft(usersHeaderCount, '/users renders duplicate <header> due to nested AdminLayout').toBe(1);
    expect.soft(familiesHeaderCount, '/families renders duplicate <header> due to nested AdminLayout').toBe(1);
  });
});
