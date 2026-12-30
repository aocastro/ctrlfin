import { test, expect } from "@playwright/test";

test("Login form submit event", async ({ page }) => {
  await page.goto("https://ctrlfin.vercel.app/login");

  await page.evaluate(() => {
    const form = document.querySelector("form");
    if (form) {
      form.addEventListener("submit", () => {
        console.log("FORM SUBMITTED");
      });
    }
  });

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');

  await page.waitForTimeout(2000);

  const submitted = await page.evaluate(() => (window as any).__formSubmitted);
  console.log("Form submitted:", submitted);
});
