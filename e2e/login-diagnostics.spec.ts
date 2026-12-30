import { test, expect } from "@playwright/test";

test("Login diagnostics - capture signIn result", async ({ page }) => {
  const errors: string[] = [];
  const logs: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
    logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  page.on("request", (request) => {
    if (request.url().includes("/api/auth")) {
      console.log("REQUEST:", request.method(), request.url());
    }
  });

  page.on("response", (response) => {
    if (response.url().includes("/api/auth")) {
      console.log("RESPONSE:", response.status(), response.url());
    }
  });

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');

  await page.waitForTimeout(3000);

  console.log("Current URL:", page.url());
  console.log("Errors:", errors.join("\n"));
  console.log("Logs:", logs.join("\n"));

  await expect(page).toHaveURL(/\/dashboard/);
});
