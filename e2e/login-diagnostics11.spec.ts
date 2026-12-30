import { test, expect } from "@playwright/test";

test("Login via keyboard Enter", async ({ page }) => {
  await page.goto("https://ctrlfin.vercel.app/login");

  await page.evaluate(() => {
    const form = document.querySelector("form");
    form?.addEventListener("submit", () => {
      (window as any).__formSubmitted = true;
    });
  });

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");

  await page.keyboard.press("Enter");
  await page.waitForTimeout(2000);

  const result = await page.evaluate(() => (window as any).__formSubmitted);
  console.log("Form submitted after Enter:", result);
  console.log("Current URL:", page.url());
});
