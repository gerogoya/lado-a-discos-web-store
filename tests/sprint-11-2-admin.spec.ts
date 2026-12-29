import { expect, test } from "@playwright/test";

test("local admin exclusion persists and SEO secondary action stays dark", async ({ page }) => {
  // Keep login, RPC and data isolated even if the dev server uses a remote configuration.
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/auth/v1/")) {
      console.log("Auth target is loopback:", ["localhost","127.0.0.1"].includes(url.hostname));
      const user = { id: "local-test", aud: "authenticated", app_metadata: {}, user_metadata: {} };
      return route.fulfill({json: url.pathname.endsWith("/user") ? user : {
        access_token: "local-test", refresh_token: "local-test", expires_in: 3600, token_type: "bearer", user
      }});
    }
    if (url.pathname.startsWith("/rest/v1/")) {
      return route.fulfill({json: url.pathname.endsWith("/rpc/is_admin") ? true : []});
    }
    return url.origin === "http://localhost:3000" ? route.continue() : route.abort();
  });
  await page.goto("http://localhost:3000/admin/");
  await expect(page.locator(".browser-exclusion")).toHaveCount(0);
  await page.getByPlaceholder("Email admin").fill("demo@example.invalid");
  await page.getByPlaceholder("Password", {exact:true}).fill("local-test");
  await page.getByRole("button", {name:"Entrar", exact:true}).click();
  await expect(page.locator(".browser-exclusion")).toBeVisible();
  await page.getByRole("button", {name:"Excluir este navegador"}).click();
  await expect(page.getByText("GA4 · Navegador excluido")).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await expect(page.getByText("GA4 · Navegador excluido")).toBeVisible();
  await expect(page.locator(".browser-exclusion button")).toHaveCount(0);
  await page.locator(".seo-dialog").evaluate((dialog: HTMLDialogElement) => dialog.showModal());
  const back = page.getByRole("button", {name:"Volver al panel"});
  await expect(back).toHaveCSS("color","rgb(36, 30, 25)");
  await back.hover();
  await expect(back).toHaveCSS("color","rgb(36, 30, 25)");
  await back.focus();
  await back.press("Enter");
  await expect(page.locator(".seo-dialog")).not.toBeVisible();
  await page.goto("/");
  await expect(page.locator(".browser-exclusion")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("lado-a-discos-tracking-off"))).toBe("1");
});
