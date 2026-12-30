import { test, expect } from "@playwright/test";

test("signIn direct test", async ({ page }) => {
  await page.goto("https://ctrlfin.vercel.app/login");

  const signInResult = await page.evaluate(async () => {
    try {
      const result = await (window as any).nextAuth.signIn("credentials", {
        email: "admin@ctrlfin.com",
        password: "admin123",
        redirect: false,
        callbackUrl: "/dashboard",
      });
      return { type: typeof result, value: result };
    } catch (err: any) {
      return { error: err.message };
    }
  });

  console.log("signIn result:", JSON.stringify(signInResult, null, 2));
});
