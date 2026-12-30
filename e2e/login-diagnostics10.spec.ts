import { test, expect } from "@playwright/test";

test("Login button click behavior", async ({ page }) => {
  let submitted = false;

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.evaluate(() => {
    const form = document.querySelector("form");
    form?.addEventListener("submit", () => {
      (window as any).__formSubmitted = true;
    });
  });

  const btn = page.locator('button[type="submit"]');
  console.log("Button visible:", await btn.isVisible());
  console.log("Button enabled:", await btn.isEnabled());

  await btn.click();
  await page.waitForTimeout(2000);

  const result = await page.evaluate(() => (window as any).__formSubmitted);
  console.log("Form submitted after click:", result);
  console.log("Current URL:", page.url());
});
