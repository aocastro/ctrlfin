import { test, expect } from "@playwright/test";

test("Login page console errors", async ({ page }) => {
  const logs: string[] = [];

  page.on("console", (msg) => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  page.on("pageerror", (err) => {
    logs.push(`[pageerror] ${err.message}`);
  });

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');

  await page.waitForTimeout(3000);

  console.log("Console logs:", logs.join("\n"));
  console.log("Current URL:", page.url());
});
