import { test, expect } from "@playwright/test";

test("Login console diagnostics", async ({ page }) => {
  const consoleLogs: string[] = [];

  page.on("console", (msg) => {
    consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
  });

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");

  await page.evaluate(() => {
    (window as any).__loginResult = null;
  });

  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);

  const result = await page.evaluate(() => (window as any).__loginResult);
  console.log("signIn result from evaluate:", JSON.stringify(result, null, 2));
  console.log("Console logs:", consoleLogs.join("\n"));
  console.log("Current URL:", page.url());
});
