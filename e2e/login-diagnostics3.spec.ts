import { test, expect } from "@playwright/test";

test("Login direct fetch diagnostics", async ({ page }) => {
  const consoleLogs: string[] = [];

  page.on("console", (msg) => {
    consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
  });

  await page.goto("https://ctrlfin.vercel.app/login");

  await page.fill('input[type="email"]', "admin@ctrlfin.com");
  await page.fill('input[type="password"]', "admin123");

  const result = await page.evaluate(async (creds) => {
    try {
      const res = await fetch("/api/auth/callback/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          email: creds.email,
          password: creds.password,
          redirect: "false",
          callbackUrl: "/dashboard",
        }),
      });

      const data = await res.json();
      return { status: res.status, data };
    } catch (err: any) {
      return { error: err.message };
    }
  }, { email: "admin@ctrlfin.com", password: "admin123" });

  console.log("fetch result:", JSON.stringify(result, null, 2));
  console.log("Console logs:", consoleLogs.join("\n"));
  console.log("Current URL:", page.url());
});
