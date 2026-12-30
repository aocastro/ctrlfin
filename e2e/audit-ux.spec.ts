import { test, expect, Page, BrowserContext } from '@playwright/test';

const BASE_URL = 'https://ctrlfin.vercel.app';
const EMAIL = process.env.AUDIT_EMAIL || 'admin@ctrlfin.com';
const PASSWORD = process.env.AUDIT_PASSWORD || 'admin123';

const PUBLIC_ROUTES = ['/login', '/register'] as const;
const DASHBOARD_ROUTES = [
  '/dashboard',
  '/transactions',
  '/transactions/new',
  '/accounts',
  '/reports',
  '/family',
  '/profile',
] as const;
const ADMIN_ROUTES = ['/admin', '/users', '/families'] as const;
const ALL_ROUTES = [...PUBLIC_ROUTES, ...DASHBOARD_ROUTES, ...ADMIN_ROUTES] as const;

const BOTTOM_NAV_ITEMS = [
  { href: '/dashboard', label: 'Início' },
  { href: '/transactions', label: 'Transações' },
  { href: '/accounts', label: 'Contas' },
  { href: '/reports', label: 'Relatórios' },
  { href: '/family', label: 'Família' },
] as const;

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 900 },
] as const;

async function loginAsAdmin(page: Page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.fill('input[type="email"], input[name="email"], #email', EMAIL);
  await page.fill('input[type="password"], input[name="password"], #password', PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
}

async function gotoSettled(page: Page, route: string) {
  const response = await page.goto(`${BASE_URL}${route}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20000,
  });
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(600);
  return response;
}

test.describe.configure({ mode: 'default' });

test.describe('CtrlFin UI/UX, Responsive, Mobile, PWA & Error Audit', () => {
  let sharedCookies: Awaited<ReturnType<BrowserContext['cookies']>> = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await loginAsAdmin(page);
    sharedCookies = await context.cookies();
    console.log(`[SETUP] Logged in as ${EMAIL}. Cookies captured: ${sharedCookies.length}`);
    await context.close();
  });

  test('1) All routes load + Tailwind CSS applied + no unstyled raw links', async ({ browser }) => {
    test.setTimeout(120000);
    const failures: string[] = [];

    // 1a. Public routes (unauthenticated)
    {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const page = await context.newPage();
      for (const route of PUBLIC_ROUTES) {
        const res = await gotoSettled(page, route);
        const status = res?.status() ?? 0;
        const cssCheck = await page.evaluate(async () => {
          const sheetLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) =>
            l.getAttribute('href')
          );
          let cssSample = '';
          let hasUnprocessedTailwind = false;
          if (sheetLinks[0]) {
            try {
              const txt = await fetch(sheetLinks[0]).then((r) => r.text());
              cssSample = txt.slice(0, 200);
              hasUnprocessedTailwind = txt.includes('@tailwind');
            } catch {}
          }
          const stylesheets = Array.from(document.styleSheets).length;
          const bodyStyle = getComputedStyle(document.body);
          const links = Array.from(document.querySelectorAll('a')).map((a) => {
            const s = getComputedStyle(a);
            return {
              text: (a.textContent || '').trim().slice(0, 40),
              href: a.getAttribute('href'),
              color: s.color,
              fontFamily: s.fontFamily,
              textDecorationLine: s.textDecorationLine,
            };
          });
          // Browser default raw unstyled link: rgb(0, 0, 238) + underline
          const rawLinks = links.filter(
            (l) => l.color === 'rgb(0, 0, 238)' && l.textDecorationLine.includes('underline')
          );
          const buttons = Array.from(document.querySelectorAll('button')).map((b) => {
            const s = getComputedStyle(b);
            return {
              text: (b.textContent || '').trim().slice(0, 30),
              bg: s.backgroundColor,
              borderRadius: s.borderRadius,
              paddingTop: s.paddingTop,
            };
          });
          const primaryBtn = document.querySelector('button.bg-blue-600');
          const primaryBtnBg = primaryBtn ? getComputedStyle(primaryBtn).backgroundColor : 'none';
          return {
            stylesheets,
            sheetLinks,
            hasUnprocessedTailwind,
            cssSample,
            primaryBtnBg,
            bodyFont: bodyStyle.fontFamily,
            bodyBg: bodyStyle.backgroundColor,
            linksCount: links.length,
            rawLinks,
            buttonsCount: buttons.length,
            styledButtonsCount: buttons.filter((b) => parseFloat(b.borderRadius) > 0 || b.bg !== 'rgba(0, 0, 0, 0)').length,
            textLen: (document.body.innerText || '').trim().length,
          };
        });
        console.log(`[ROUTE+CSS] ${route} => HTTP ${status}, stylesheets=${cssCheck.stylesheets}, hasUnprocessedTailwind=${cssCheck.hasUnprocessedTailwind}, primaryBtnBg=${cssCheck.primaryBtnBg}, bodyBg=${cssCheck.bodyBg}, links=${cssCheck.linksCount}, rawLinks=${cssCheck.rawLinks.length}, styledBtns=${cssCheck.styledButtonsCount}/${cssCheck.buttonsCount}`);
        if (route === '/login') {
          const cssSnippet = await page.evaluate(async (href) => {
            if (!href) return '';
            const txt = await fetch(href).then((r) => r.text());
            const idx = txt.indexOf('@tailwind');
            return idx >= 0 ? txt.slice(Math.max(0, idx - 20), idx + 120) : txt.slice(0, 200);
          }, cssCheck.sheetLinks[0]);
          console.log(`[CSS-SAMPLE] links=${JSON.stringify(cssCheck.sheetLinks)}, totalBytes/snippet=${JSON.stringify(cssSnippet)}`);
        }
        if (status >= 400 || status === 0) failures.push(`${route} returned HTTP ${status}`);
        if (cssCheck.stylesheets === 0) failures.push(`${route} has 0 stylesheets loaded`);
        if (cssCheck.hasUnprocessedTailwind) failures.push(`${route} CSS contains raw unprocessed @tailwind directives`);
        if (cssCheck.rawLinks.length > 0) failures.push(`${route} has unstyled raw links: ${JSON.stringify(cssCheck.rawLinks)}`);
        if (cssCheck.textLen === 0) failures.push(`${route} rendered empty body`);
      }
      await context.close();
    }

    // 1b. Authenticated routes (dashboard + admin)
    {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
      await context.addCookies(sharedCookies);
      const page = await context.newPage();

      for (const route of [...DASHBOARD_ROUTES, ...ADMIN_ROUTES]) {
        const res = await gotoSettled(page, route);
        const status = res?.status() ?? 0;
        const currentPath = new URL(page.url()).pathname;

        const cssCheck = await page.evaluate(() => {
          const stylesheets = Array.from(document.styleSheets).length;
          const bodyStyle = getComputedStyle(document.body);
          const links = Array.from(document.querySelectorAll('a')).map((a) => {
            const s = getComputedStyle(a);
            return {
              text: (a.textContent || '').trim().slice(0, 40),
              href: a.getAttribute('href'),
              color: s.color,
              textDecorationLine: s.textDecorationLine,
            };
          });
          const rawLinks = links.filter(
            (l) => l.color === 'rgb(0, 0, 238)' && l.textDecorationLine.includes('underline')
          );
          const h1 = document.querySelector('h1');
          const h1Style = h1 ? getComputedStyle(h1) : null;
          return {
            stylesheets,
            bodyFont: bodyStyle.fontFamily,
            bodyBg: bodyStyle.backgroundColor,
            h1FontSize: h1Style?.fontSize ?? 'none',
            h1FontWeight: h1Style?.fontWeight ?? 'none',
            linksCount: links.length,
            rawLinks,
            textLen: (document.body.innerText || '').trim().length,
          };
        });

        console.log(
          `[ROUTE+CSS] ${route} (final=${currentPath}) => HTTP ${status}, stylesheets=${cssCheck.stylesheets}, bodyBg=${cssCheck.bodyBg}, h1=${cssCheck.h1FontSize}/${cssCheck.h1FontWeight}, rawLinks=${cssCheck.rawLinks.length}`
        );

        if (status >= 400 || status === 0) failures.push(`${route} returned HTTP ${status}`);
        if (currentPath !== route) failures.push(`${route} redirected unexpectedly to ${currentPath}`);
        if (cssCheck.stylesheets === 0) failures.push(`${route} has 0 stylesheets`);
        if (cssCheck.rawLinks.length > 0) failures.push(`${route} has unstyled raw links: ${JSON.stringify(cssCheck.rawLinks)}`);
        if (cssCheck.textLen === 0) failures.push(`${route} rendered empty body`);
      }
      await context.close();
    }

    expect(failures, `Route/CSS failures:\n${failures.join('\n')}`).toEqual([]);
  });

  test('2) Horizontal overflow check (scrollWidth <= innerWidth) across Mobile (375x812) & Desktop (1280x900)', async ({ browser }) => {
    test.setTimeout(120000);
    const overflowFailures: string[] = [];

    for (const vp of VIEWPORTS) {
      // Public routes unauthenticated
      const pubCtx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const pubPage = await pubCtx.newPage();
      for (const route of PUBLIC_ROUTES) {
        await gotoSettled(pubPage, route);
        const metrics = await pubPage.evaluate(() => {
          const sw = document.documentElement.scrollWidth;
          const iw = window.innerWidth;
          const offenders = Array.from(document.querySelectorAll('*'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && (r.right > iw + 1 || r.left < -1);
            })
            .slice(0, 5)
            .map((el) => ({
              tag: el.tagName,
              cls: String(el.className).slice(0, 80),
              right: Math.round(el.getBoundingClientRect().right),
              left: Math.round(el.getBoundingClientRect().left),
            }));
          return { sw, iw, offenders };
        });
        console.log(`[OVERFLOW][${vp.name}] ${route} => scrollWidth=${metrics.sw}, innerWidth=${metrics.iw}`);
        if (metrics.sw > metrics.iw) {
          overflowFailures.push(`[${vp.name}] ${route}: scrollWidth(${metrics.sw}) > innerWidth(${metrics.iw}) offenders=${JSON.stringify(metrics.offenders)}`);
        }
      }
      await pubCtx.close();

      // Authenticated routes
      const authCtx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await authCtx.addCookies(sharedCookies);
      const authPage = await authCtx.newPage();
      for (const route of [...DASHBOARD_ROUTES, ...ADMIN_ROUTES]) {
        await gotoSettled(authPage, route);
        const metrics = await authPage.evaluate(() => {
          const sw = document.documentElement.scrollWidth;
          const iw = window.innerWidth;
          const offenders = Array.from(document.querySelectorAll('*'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && (r.right > iw + 1 || r.left < -1);
            })
            .slice(0, 5)
            .map((el) => ({
              tag: el.tagName,
              cls: String(el.className).slice(0, 80),
              right: Math.round(el.getBoundingClientRect().right),
              left: Math.round(el.getBoundingClientRect().left),
            }));
          return { sw, iw, offenders };
        });
        console.log(`[OVERFLOW][${vp.name}] ${route} => scrollWidth=${metrics.sw}, innerWidth=${metrics.iw}`);
        if (metrics.sw > metrics.iw) {
          overflowFailures.push(`[${vp.name}] ${route}: scrollWidth(${metrics.sw}) > innerWidth(${metrics.iw}) offenders=${JSON.stringify(metrics.offenders)}`);
        }
      }
      await authCtx.close();
    }

    expect(overflowFailures, `Horizontal overflow detected:\n${overflowFailures.join('\n')}`).toEqual([]);
  });

  test('3) Header, user dropdown, and BottomNav on all dashboard & admin routes (no duplicates, active state)', async ({ browser }) => {
    test.setTimeout(120000);
    const navFailures: string[] = [];

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.addCookies(sharedCookies);
      const page = await context.newPage();

      for (const route of DASHBOARD_ROUTES) {
        await gotoSettled(page, route);

        const headerCount = await page.locator('header').count();
        const navCount = await page.locator('nav').count();
        console.log(`[NAV][${vp.name}] ${route} => headerCount=${headerCount}, navCount=${navCount}`);

        if (headerCount !== 1) {
          navFailures.push(`[${vp.name}] ${route}: expected 1 <header>, found ${headerCount}`);
        }
        if (navCount !== 1) {
          navFailures.push(`[${vp.name}] ${route}: expected 1 <nav> (BottomNav), found ${navCount}`);
        }

        // Check BottomNav items & active state
        const bottomNavData = await page.evaluate((items) => {
          const nav = document.querySelector('nav');
          if (!nav) return { missing: true, links: [] };
          const navLinks = Array.from(nav.querySelectorAll('a')).map((a) => {
            const cls = a.className || '';
            const dot = a.querySelector('span.rounded-full');
            return {
              href: a.getAttribute('href'),
              text: (a.textContent || '').trim(),
              isActiveClass: cls.includes('text-blue-600') || cls.includes('text-blue-400'),
              hasDot: Boolean(dot),
            };
          });
          return { missing: false, links: navLinks, expectedCount: items.length };
        }, BOTTOM_NAV_ITEMS as unknown as Array<{ href: string; label: string }>);

        if (bottomNavData.missing) {
          navFailures.push(`[${vp.name}] ${route}: BottomNav <nav> missing`);
        } else {
          if (bottomNavData.links.length !== 5) {
            navFailures.push(`[${vp.name}] ${route}: BottomNav expected 5 links, got ${bottomNavData.links.length}`);
          }
          const activeLinks = bottomNavData.links.filter((l) => l.isActiveClass);
          const expectedActive = BOTTOM_NAV_ITEMS.find((i) => i.href === route);
          if (expectedActive) {
            if (activeLinks.length !== 1 || activeLinks[0].href !== route) {
              navFailures.push(
                `[${vp.name}] ${route}: BottomNav active state mismatch. Expected ${route}, got ${JSON.stringify(activeLinks)}`
              );
            }
          }
        }

        // Check Header user dropdown on /dashboard (and verify user info + Perfil + Sair + bounds)
        if (route === '/dashboard') {
          const menuBtn = page.locator('header button[aria-label="Menu"]');
          await expect.soft(menuBtn).toBeVisible();
          if (await menuBtn.isVisible()) {
            await menuBtn.click();
            await page.waitForTimeout(250);
            const dropdownInfo = await page.evaluate((iw) => {
              const header = document.querySelector('header');
              const perfilLink = header?.querySelector('a[href="/profile"]');
              const sairBtn = Array.from(header?.querySelectorAll('button') || []).find((b) =>
                (b.textContent || '').includes('Sair')
              );
              const dropdown = perfilLink?.parentElement;
              const rect = dropdown?.getBoundingClientRect();
              return {
                open: Boolean(perfilLink && sairBtn),
                dropdownText: (dropdown?.textContent || '').trim(),
                rect: rect ? { left: rect.left, right: rect.right, width: rect.width } : null,
                overflowsViewport: rect ? rect.left < 0 || rect.right > iw : false,
              };
            }, vp.width);

            console.log(`[DROPDOWN][${vp.name}] ${JSON.stringify(dropdownInfo)}`);
            if (!dropdownInfo.open) {
              navFailures.push(`[${vp.name}] Header dropdown did not open with Perfil & Sair`);
            }
            if (!dropdownInfo.dropdownText.includes(EMAIL)) {
              navFailures.push(`[${vp.name}] Header dropdown missing user email (${EMAIL}): got "${dropdownInfo.dropdownText}"`);
            }
            if (dropdownInfo.overflowsViewport) {
              navFailures.push(`[${vp.name}] Header dropdown overflows viewport: ${JSON.stringify(dropdownInfo.rect)}`);
            }
            // Close dropdown
            await page.locator('header div.fixed.inset-0').click({ force: true }).catch(() => {});
          } else {
            navFailures.push(`[${vp.name}] Header menu button not visible on /dashboard`);
          }
        }
      }

      // Also check Admin routes for duplicate headers!
      for (const adminRoute of ADMIN_ROUTES) {
        await gotoSettled(page, adminRoute);
        const headerCount = await page.locator('header').count();
        console.log(`[ADMIN-NAV][${vp.name}] ${adminRoute} => headerCount=${headerCount}`);
        if (headerCount !== 1) {
          navFailures.push(`[${vp.name}] ${adminRoute}: expected 1 <header>, found ${headerCount} (duplicate header bug!)`);
        }
      }

      await context.close();
    }

    expect(navFailures, `Navigation/Header/BottomNav issues:\n${navFailures.join('\n')}`).toEqual([]);
  });

  test('4) /profile page functionality: loads user data, saves changes, logout works', async ({ browser }) => {
    test.setTimeout(60000);
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await context.addCookies(sharedCookies);
    const page = await context.newPage();

    const apiCalls: Array<{ method: string; url: string; status: number }> = [];
    page.on('response', (res) => {
      if (res.url().includes('/api/')) {
        apiCalls.push({ method: res.request().method(), url: res.url(), status: res.status() });
      }
    });

    await gotoSettled(page, '/profile');

    const nameInput = page.locator('input[type="text"]').first();
    const loadedName = await nameInput.inputValue();
    const pageText = await page.locator('main').innerText();
    const emailDisplayed = pageText.includes(EMAIL);

    console.log(`[PROFILE] loadedName="${loadedName}", emailDisplayed=${emailDisplayed}, pageText="${pageText.replace(/\n+/g, ' | ')}"`);

    const profileBugs: string[] = [];
    if (!loadedName || loadedName.trim() === '') {
      profileBugs.push('BUG: /profile does not load user name into input (value is empty string, displays fallback "Usuário")');
    }
    if (!emailDisplayed) {
      profileBugs.push(`BUG: /profile does not load user email (${EMAIL}) — displays "—"`);
    }

    // Test Save Changes button
    const testName = `Admin Audit ${Date.now()}`;
    await nameInput.fill(testName);
    const saveRequestsBefore = apiCalls.length;
    await page.getByRole('button', { name: /Salvar/i }).click();
    await page.waitForTimeout(1000);
    const saveRequestsAfter = apiCalls.slice(saveRequestsBefore);
    const saveBtnText = await page.getByRole('button', { name: /Salvo|Salvar/i }).innerText();
    console.log(`[PROFILE] After Save click: btnText="${saveBtnText}", API calls=${JSON.stringify(saveRequestsAfter)}`);

    const didCallPersistApi = saveRequestsAfter.some(
      (c) => (c.method === 'PUT' || c.method === 'PATCH' || c.method === 'POST') && c.url.includes('/api/users')
    );
    if (!didCallPersistApi) {
      profileBugs.push('BUG: /profile "Salvar Alterações" only sets local UI state ("Salvo!") and makes NO API request to persist user name');
    }

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    const nameAfterReload = await page.locator('input[type="text"]').first().inputValue();
    console.log(`[PROFILE] After reload: nameInput="${nameAfterReload}"`);
    if (nameAfterReload !== testName) {
      profileBugs.push(`BUG: /profile changes do not persist after reload (expected "${testName}", got "${nameAfterReload}")`);
    }

    // Test Logout ("Sair da conta")
    await page.getByRole('button', { name: /Sair da conta/i }).click();
    await page.waitForTimeout(2000);
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    const urlAfterLogoutClick = new URL(page.url()).pathname;
    console.log(`[PROFILE] URL after clicking "Sair da conta": ${urlAfterLogoutClick}`);

    // Now navigate to /dashboard to check whether session was actually cleared!
    await gotoSettled(page, '/dashboard');
    const urlAfterTryingDashboard = new URL(page.url()).pathname;
    console.log(`[PROFILE] URL when visiting /dashboard after "Sair da conta": ${urlAfterTryingDashboard}`);

    if (urlAfterLogoutClick !== '/login' || urlAfterTryingDashboard === '/dashboard') {
      profileBugs.push(
        `BUG: /profile "Sair da conta" does NOT call signOut() — only calls router.push("/login"), leaving session cookie active (redirected back to ${urlAfterLogoutClick} / ${urlAfterTryingDashboard})`
      );
    }

    await context.close();
    expect(profileBugs, profileBugs.join('\n')).toEqual([]);
  });

  test('5) PWA manifest (/manifest.json), HTML manifest link, and PWA icons (/icon-192.png, /icon-512.png)', async ({ browser }) => {
    test.setTimeout(60000);
    const context = await browser.newContext();
    const page = await context.newPage();

    const pwaIssues: string[] = [];

    // 5a. Check HTML <link rel="manifest"> on /login
    await gotoSettled(page, '/login');
    const headTags = await page.evaluate(() => ({
      manifestLink: document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? null,
      themeColorMeta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
      appleTouchIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') ?? null,
    }));
    console.log(`[PWA] Head tags: ${JSON.stringify(headTags)}`);
    if (!headTags.manifestLink) {
      pwaIssues.push('BUG: Missing <link rel="manifest" href="/manifest.json"> in HTML <head> (RootLayout metadata lacks manifest)');
    }

    // 5b. Check /manifest.json
    const manifestRes = await page.request.get(`${BASE_URL}/manifest.json`);
    const manifestStatus = manifestRes.status();
    console.log(`[PWA] GET /manifest.json => HTTP ${manifestStatus}`);
    expect.soft(manifestStatus, '/manifest.json should return 200').toBe(200);
    if (manifestStatus !== 200) {
      pwaIssues.push(`/manifest.json returned HTTP ${manifestStatus}`);
    } else {
      const manifestJson = await manifestRes.json();
      console.log(`[PWA] manifest.json => name=${manifestJson.name}, display=${manifestJson.display}, start_url=${manifestJson.start_url}, icons=${JSON.stringify(manifestJson.icons)}`);
      if (!manifestJson.name || !manifestJson.start_url || !manifestJson.display || !Array.isArray(manifestJson.icons)) {
        pwaIssues.push('manifest.json missing required PWA fields');
      }
    }

    // 5c. Check /icon-192.png and /icon-512.png (and /favicon.ico)
    for (const iconPath of ['/icon-192.png', '/icon-512.png']) {
      const iconRes = await page.request.get(`${BASE_URL}${iconPath}`);
      const status = iconRes.status();
      const ct = iconRes.headers()['content-type'] || '';
      console.log(`[PWA] GET ${iconPath} => HTTP ${status}, content-type=${ct}`);
      if (status !== 200 || !ct.startsWith('image/')) {
        pwaIssues.push(`BUG: PWA icon ${iconPath} failed (HTTP ${status}, content-type="${ct}") — missing from public/`);
      }
    }

    await context.close();
    expect(pwaIssues, pwaIssues.join('\n')).toEqual([]);
  });

  test('6) Zero JS console errors, zero uncaught page errors, zero HTTP 500s (and track HTTP 4xx) across all routes', async ({ browser }) => {
    test.setTimeout(120000);

    const consoleErrors: Array<{ vp: string; route: string; text: string }> = [];
    const pageErrors: Array<{ vp: string; route: string; message: string }> = [];
    const http500s: Array<{ vp: string; route: string; status: number; method: string; url: string }> = [];
    const http4xxs: Array<{ vp: string; route: string; status: number; method: string; url: string }> = [];

    for (const vp of VIEWPORTS) {
      // Public routes
      {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
        const page = await ctx.newPage();
        let activeRoute = '';

        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            consoleErrors.push({ vp: vp.name, route: activeRoute, text: msg.text() });
          }
        });
        page.on('pageerror', (err) => {
          pageErrors.push({ vp: vp.name, route: activeRoute, message: err.message });
        });
        page.on('response', (res) => {
          const s = res.status();
          if (s >= 500) {
            http500s.push({ vp: vp.name, route: activeRoute, status: s, method: res.request().method(), url: res.url() });
          } else if (s >= 400) {
            http4xxs.push({ vp: vp.name, route: activeRoute, status: s, method: res.request().method(), url: res.url() });
          }
        });

        for (const route of PUBLIC_ROUTES) {
          activeRoute = route;
          await gotoSettled(page, route);
        }
        await ctx.close();
      }

      // Authenticated routes
      {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
        await ctx.addCookies(sharedCookies);
        const page = await ctx.newPage();
        let activeRoute = '';

        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            consoleErrors.push({ vp: vp.name, route: activeRoute, text: msg.text() });
          }
        });
        page.on('pageerror', (err) => {
          pageErrors.push({ vp: vp.name, route: activeRoute, message: err.message });
        });
        page.on('response', (res) => {
          const s = res.status();
          if (s >= 500) {
            http500s.push({ vp: vp.name, route: activeRoute, status: s, method: res.request().method(), url: res.url() });
          } else if (s >= 400) {
            http4xxs.push({ vp: vp.name, route: activeRoute, status: s, method: res.request().method(), url: res.url() });
          }
        });

        for (const route of [...DASHBOARD_ROUTES, ...ADMIN_ROUTES]) {
          activeRoute = route;
          await gotoSettled(page, route);
        }
        await ctx.close();
      }
    }

    console.log(`[ERRORS] consoleErrors (${consoleErrors.length}):`, JSON.stringify(consoleErrors, null, 2));
    console.log(`[ERRORS] pageErrors (${pageErrors.length}):`, JSON.stringify(pageErrors, null, 2));
    console.log(`[ERRORS] http500s (${http500s.length}):`, JSON.stringify(http500s, null, 2));
    console.log(`[ERRORS] http4xxs (${http4xxs.length}):`, JSON.stringify(http4xxs, null, 2));

    expect.soft(pageErrors, 'Uncaught page errors').toEqual([]);
    expect.soft(http500s, 'HTTP 5xx responses').toEqual([]);
    expect.soft(http4xxs, 'HTTP 4xx responses').toEqual([]);
    expect(consoleErrors, 'JS console errors').toEqual([]);
  });

  test('7) Dark mode audit across key routes (theme toggle/class & computed dark colors)', async ({ browser }) => {
    test.setTimeout(60000);
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      colorScheme: 'dark',
    });
    await context.addCookies(sharedCookies);
    const page = await context.newPage();

    const darkIssues: string[] = [];
    for (const route of ['/dashboard', '/transactions', '/accounts', '/reports', '/family', '/profile', '/admin']) {
      await gotoSettled(page, route);
      const darkInfo = await page.evaluate(() => {
        const htmlHasDark = document.documentElement.classList.contains('dark');
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const bodyColor = getComputedStyle(document.body).color;
        const mainWrapper = document.querySelector('div.min-h-screen');
        const wrapperBg = mainWrapper ? getComputedStyle(mainWrapper).backgroundColor : 'none';
        const header = document.querySelector('header');
        const headerBg = header ? getComputedStyle(header).backgroundColor : 'none';
        return { htmlHasDark, bodyBg, bodyColor, wrapperBg, headerBg };
      });
      console.log(`[DARK][${route}] ${JSON.stringify(darkInfo)}`);
      if (!darkInfo.htmlHasDark) {
        darkIssues.push(`${route}: <html class="dark"> not applied under prefers-color-scheme: dark`);
      }
      if (
        darkInfo.wrapperBg === 'rgba(0, 0, 0, 0)' ||
        darkInfo.wrapperBg === 'rgb(249, 250, 251)' ||
        darkInfo.wrapperBg === 'rgb(255, 255, 255)'
      ) {
        darkIssues.push(`${route}: dark:bg-gray-900 wrapper background not applied (got ${darkInfo.wrapperBg}) because Tailwind CSS is uncompiled`);
      }
      if (darkInfo.headerBg === 'rgba(0, 0, 0, 0)') {
        darkIssues.push(`${route}: dark header background not applied (got ${darkInfo.headerBg})`);
      }
    }

    await context.close();
    expect(darkIssues, darkIssues.join('\n')).toEqual([]);
  });
});
