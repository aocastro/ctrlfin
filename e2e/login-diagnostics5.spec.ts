import { test, expect } from "@playwright/test";

test("signIn console capture", async ({ page }) => {
  const logs: string[] = [];

  page.on("console", (msg) => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.evaluate(() => {
    const original = (window as any).nextAuth?.signIn;
    if (original) {
      (window as any).nextAuth.signIn = async (...args: any[]) => {
        const result = await original(...args);
        (window as any).__signInResult = result;
        return result;
      };
    }
  });

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');

  await page.waitForTimeout(3000);

  const result = await page.evaluate(() => (window as any).__signInResult);
  console.log("signIn result:", JSON.stringify(result, null, 2));
  console.log("Console logs:", logs.join("\n"));
  console.log("Current URL:", page.url());
});
