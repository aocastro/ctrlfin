import { test, expect } from "@playwright/test";

test("Inspect login form HTML", async ({ page }) => {
  await page.goto("https://ctrlfin.vercel.app/login");

  const formHTML = await page.evaluate(() => {
    const form = document.querySelector("form");
    return form ? form.outerHTML.substring(0, 800) : "NO FORM FOUND";
  });

  console.log("Form HTML:", formHTML);
});
