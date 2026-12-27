// Test the exported admin entirely offline, including mocked auth and publication.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => console.error(e.message.slice(0,160)));

  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const origin = "http://localhost:3337";
  let requests = 0;
  const sample = JSON.parse(readFileSync(".local/seo-catalog.json","utf8"))[0];
  const state = { stage: "idle", revision: 4, published: 2, target: 2, changed_at: new Date().toISOString() };
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      let path = url.pathname.slice(base.length);
      if (path.endsWith("/")) path += "index.html";
      const file = resolve("out", "." + path);
      if (!file.startsWith(resolve("out") + sep)) return route.abort();
      try {
        return route.fulfill({ body: readFileSync(file), contentType: path.endsWith(".js") ? "application/javascript"
          : path.endsWith(".css") ? "text/css" : "text/html" });
      } catch { return route.fulfill({ status: 404 }); }
    }

    const reply = json => route.fulfill({ json, headers: { "access-control-allow-origin": "*",
      "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST, OPTIONS" } });
    if (route.request().method() === "OPTIONS") return reply({});
    if (url.pathname.endsWith("/is_admin")) return reply(true);
    if (sample && url.pathname.endsWith("/products") && url.searchParams.has("slug")) {
      assert.equal(url.searchParams.get("slug"), "eq." + sample.slug);
      return reply([{ ...sample, status:"reserved", price:1234567 }]);
    }
    if (url.pathname.endsWith("/catalog_seo")) return reply(state);
    if (url.pathname.endsWith("/catalog-seo")) {
      requests++;
      state.stage = "accepted";
      state.target = state.revision;
      return reply({ message: "Accepted" });
    }
    if (/contact_settings|homepage_content/.test(url.pathname)) return route.fulfill({status: 404, json: {}, headers: {"access-control-allow-origin":"*"}});
    return reply([]);
  });
  const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    access_token: "mock", refresh_token: "mock", expires_at: Date.now()/1000 + 3600,
    user: { id: "mock", email: "admin@example.org" }
  })), "sb-" + project + "-auth-token");
  if (sample) {
    await page.goto(origin + base + "/producto/?slug=" + sample.slug);
    await page.locator(".detail-price").filter({hasText:/1.234.567/}).waitFor();
    assert.equal(await page.locator("h1").textContent(), sample.title.trim() || sample.album.trim());
    const canonical = "https://www.ladoadiscos.com" + base + "/producto/" + sample.slug + "/";
    assert.equal(await page.locator('head link[rel="canonical"]').getAttribute("href"), canonical);
    await page.goto(origin + base + "/producto/" + sample.slug + "/");
    await page.locator(".detail-price").filter({hasText:/1.234.567/}).waitFor();
    assert.equal(await page.getByText("Agregar al carrito").count(), 0);
  }
  await page.goto(origin + base + "/admin/");

  const dialog = page.getByRole("dialog", {name:"Antes de salir del panel"});
  await page.locator(".seo-banner").getByText(/pendientes/).waitFor();
  for (const action of ["Ver sitio", "Salir", "back"]) {
    if (action === "back") await page.evaluate(() => history.back());
    else await page.getByText(action, { exact: true }).first().click();
    await dialog.waitFor();
    await dialog.getByText("Volver al panel").click();
    assert(page.url().endsWith("/admin/"));
  }
  await page.getByText("Salir", {exact:true}).click();
  await dialog.getByText(/Actualizar catálogo SEO/).click();
  await page.getByText(/Ya podés salir/).first().waitFor();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(requests, 1);
  await page.getByText("Ver sitio", { exact: true }).click();
  await page.waitForURL(origin + base + "/");
  console.log("Admin navigation, history, sign-out, dispatch and exit OK");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await browser.close(); }
