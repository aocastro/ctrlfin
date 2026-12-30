import { test, expect } from "@playwright/test";

test("Check form onsubmit attribute", async ({ page }) => {
  await page.goto("https://ctrlfin.vercel.app/login");

  const hasSubmitHandler = await page.evaluate(() => {
    const form = document.querySelector("form");
    // React event handlers are not in the HTML attribute,
    // so check via React internal state or dispatch manually
    let fired = false;
    form?.addEventListener("submit", () => {
      fired = true;
    });
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    return fired;
  });

  console.log("Form submit handler fired (manual dispatch):", hasSubmitHandler);
});
