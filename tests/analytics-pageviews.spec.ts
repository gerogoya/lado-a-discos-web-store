import { expect, test, type Page } from "@playwright/test";

const legacy = "/producto/vinilo-12-pulgadas-004/";
const query = "/producto/?slug=the-cult-sonic-temple&utm_source=test";
const row = (slug: string) => ({
  id: slug, slug, artist: slug.includes("004") ? "Saxon" : "The Cult",
  title: slug.includes("004") ? "Strong Arm Metal" : "Sonic Temple", album: "",
  status: "published", price: 15000, currency: "ARS", stock: 1,
  genre: "Rock", country: "UK", year: 1989, media_condition: "VG", sleeve_condition: "VG",
  product_images: [], product_identifiers: [], description: "", visible_in_main_list: true
});

async function setup(page: Page, consent?: "accepted" | "declined") {
  await page.route("**/analytics-preview.js", route => route.fulfill({ contentType: "application/javascript", body: "" }));
  if (consent) await page.addInitScript(value => localStorage.setItem("lado-a-discos-analytics-consent", value), consent);
  // Inspect the actual application gtag queue without sending test traffic to Google.
  await page.route("https://www.googletagmanager.com/**", route => route.fulfill({ contentType: "application/javascript", body: "" }));
  await page.route("**/rest/v1/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/homepage_content")) return route.fulfill({ json: { heading: "Test", body: "" } });
    if (url.pathname.endsWith("/homepage_sections")) return route.fulfill({ json: [] });
    if (url.pathname.endsWith("/contact_settings")) return route.fulfill({ json: { whatsapp: "123456789", socials: [] } });
    const slug = url.searchParams.get("slug")?.replace(/^eq\./, "");
    return route.fulfill({ json: url.pathname.endsWith("/products") ? (slug ? row(slug) : []) : null });
  });
}

async function views(page: Page) {
  return page.evaluate(() => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer || [])
    .map(entry => Array.from(entry)).filter(entry => entry[0] === "event" && entry[1] === "page_view")
    .map(entry => entry[2] as { page_title: string; page_location: string; page_referrer: string }));
}

for (const path of [legacy, query]) {
  test(`resolved title and one view on direct entry: ${path}`, async ({ page }) => {
    await setup(page, "accepted");
    await page.goto(path);
    const title = path === legacy ? "Saxon - Strong Arm Metal | LADO A DISCOS" : "The Cult - Sonic Temple | LADO A DISCOS";
    await expect(page).toHaveTitle(title);
    await expect.poll(() => views(page)).toHaveLength(1);
    expect(await events(page, "view_item")).toMatchObject([{ value: 15000, currency: "ARS" }]);
    expect((await views(page))[0]).toMatchObject({ page_title: title, page_location: page.url() });
    await page.getByRole("button", { name: "Agregar al carrito", exact: true }).click();
    await expect(page.getByRole("button", { name: "En carrito", exact: true })).toBeDisabled();
    expect(await views(page)).toHaveLength(1);
  });
}

test("late consent sends only the current screen; back and forward are new visits", async ({ page }) => {
  await setup(page);
  await page.goto(legacy);
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  expect(await views(page)).toHaveLength(0);
  await page.getByRole("button", { name: "Aceptar", exact: true }).click();
  await expect.poll(() => views(page)).toHaveLength(1);
  await page.getByRole("link", { name: "Volver al catalogo", exact: true }).click();
  await expect.poll(() => views(page)).toHaveLength(2);
  await page.goBack();
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  await expect.poll(() => views(page)).toHaveLength(3);
  await page.goForward();
  await expect(page).toHaveTitle("LADO A DISCOS | Vinilos usados y nuevos");
  await expect.poll(() => views(page)).toHaveLength(4);
  expect((await views(page))[1].page_referrer).toContain(legacy);
});

test("slow response and query changes never send an old product under the new URL", async ({ page }) => {
  await setup(page, "accepted");
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/rest/v1/products?**", async route => {
    const slug = new URL(route.request().url()).searchParams.get("slug")!.slice(3);
    if (slug === "slow") await hold;
    await route.fulfill({ json: row(slug) });
  });
  // The loading title is already in the static HTML. Wait for hydration and the actual delayed request.
  const started = page.waitForRequest(req => new URL(req.url()).searchParams.get("slug") === "eq.slow");
  await page.goto("/producto/?slug=slow");
  await started;
  await expect(page).toHaveTitle("Cargando disco | LADO A DISCOS");
  expect(await views(page)).toHaveLength(0);
  await page.evaluate(() => history.pushState(null, "", "/producto/?slug=vinilo-12-pulgadas-004&utm_source=test"));
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  await expect.poll(() => views(page)).toHaveLength(1);
  release();
  await page.getByRole("button", { name: "Agregar al carrito", exact: true }).click();
  expect((await views(page))[0].page_location).toContain("slug=vinilo-12-pulgadas-004&utm_source=test");
  expect(await views(page)).toHaveLength(1);
});

for (const state of ["missing", "error", "draft"]) {
  test(`legacy ${state} never falls back to seed identity`, async ({ page }) => {
    await setup(page, "accepted");
    await page.route("**/rest/v1/products?**", route => route.fulfill({
      status: state === "error" ? 500 : 200,
      headers: { "Retry-After": "0" },
      json: state === "missing" ? null : state === "draft" ? { ...row("004"), status: "draft" } : { message: "unavailable" }
    }));
    await page.goto(legacy);
    await expect(page).toHaveTitle(`${state === "error" ? "No se pudo cargar el disco" : "Disco no encontrado"} | LADO A DISCOS`);
    await expect.poll(() => views(page)).toHaveLength(1);
    expect(await events(page, "view_item")).toEqual([]);
    expect((await views(page))[0].page_title).not.toContain("Artista por completar");
    await expect(page.getByRole("button", { name: "Agregar al carrito", exact: true })).toHaveCount(0);
  });
}

test("declined consent and admin never initialize analytics", async ({ page }) => {
  await setup(page, "declined");
  await page.goto(legacy);
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  expect(await views(page)).toHaveLength(0);
  await expect(page.locator('script[src*="googletagmanager"],script[src*="analytics-preview"]')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("lado-a-discos-analytics-consent", "accepted"));
  await page.goto("/admin/");
  await expect(page.locator('script[src*="googletagmanager"],script[src*="analytics-preview"]')).toHaveCount(0);
  expect(await views(page)).toHaveLength(0);
});

test("accepting after multiple screens does not replay previous visits", async ({ page }) => {
  await setup(page);
  await page.goto("/producto/?slug=vinilo-12-pulgadas-004");
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  await page.evaluate(() => history.pushState(null, "", "/producto/?slug=the-cult-sonic-temple"));
  await expect(page).toHaveTitle("The Cult - Sonic Temple | LADO A DISCOS");
  await page.getByRole("button", { name: "Aceptar", exact: true }).click();
  await expect.poll(() => views(page)).toHaveLength(1);
  expect((await views(page))[0].page_title).toBe("The Cult - Sonic Temple | LADO A DISCOS");
});

test("admin disables an already initialized tag and leaving resumes public views", async ({ page }) => {
  await setup(page, "accepted");
  await page.goto(query);
  await expect.poll(() => views(page)).toHaveLength(1);
  await page.evaluate(() => history.pushState(null, "", "/admin/"));
  await expect.poll(() => page.evaluate(() => (window as unknown as Record<string, unknown>)["ga-disable-G-NWYWRTJ1DJ"])).toBe(true);
  expect(await views(page)).toHaveLength(1);
  await page.goBack();
  await expect.poll(() => views(page)).toHaveLength(2);
});

test("a resolved product waits for the Google tag before queuing its first view", async ({ page }) => {
  await setup(page, "accepted");
  let releaseTag!: () => void;
  const holdTag = new Promise<void>(resolve => { releaseTag = resolve; });
  await page.route("**/analytics-preview.js", async route => {
    await holdTag;
    await route.fulfill({ contentType: "application/javascript", body: "" });
  });
  await page.goto(legacy, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle("Saxon - Strong Arm Metal | LADO A DISCOS");
  expect(await views(page)).toHaveLength(0);
  releaseTag();
  await expect.poll(() => views(page)).toHaveLength(1);
  expect((await views(page))[0].page_title).toBe("Saxon - Strong Arm Metal | LADO A DISCOS");
});

async function events(page: Page, name: string) {
  return page.evaluate(event => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer || [])
    .map(entry => Array.from(entry)).filter(entry => entry[0] === "event" && entry[1] === event)
    .map(entry => entry[2] as Record<string, unknown>), name);
}

test("browser exclusion precedes tag, persists and resumes once", async ({ page }) => {
  await setup(page, "accepted");
  let tags = 0;
  page.on("request", req => { if (/googletagmanager|analytics-preview/.test(req.url())) tags++; });
  await page.goto("/?tracking=off&keep=1#catalog");
  await expect(page).toHaveURL(/\/?\?keep=1#catalog$/);
  await expect(page.getByText(/Medición desactivada/)).toBeVisible();
  await page.reload();
  await expect(page.locator(".floating-whatsapp")).toBeVisible();
  expect(tags).toBe(0);
  await page.evaluate(() => history.pushState(null, "", "/?tracking=on"));
  await expect.poll(() => views(page)).toHaveLength(1);
  expect((await views(page))[0].page_location).toBe(page.url());
  await page.evaluate(() => history.pushState(null, "", "/?tracking=off"));
  await expect(page.getByText(/Medición desactivada/)).toBeVisible();
  await page.evaluate(() => history.pushState(null, "", "/?tracking=invalid"));
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lado-a-discos-tracking-off"))).toBe("1");
  expect(await views(page)).toHaveLength(1);
});

test("on never grants consent and revocation stops collection", async ({ page }) => {
  await setup(page);
  await page.goto("/privacidad/?tracking=on");
  await page.getByText(/Exclusión eliminada/).waitFor();
  expect(await views(page)).toHaveLength(0);
  await page.getByRole("button", { name: "Aceptar", exact: true }).click();
  await expect.poll(() => views(page)).toHaveLength(1);
  await page.getByText("Cambiar mi elección de Analytics").click();
  await page.getByText("Rechazar").click();
  expect(await views(page)).toHaveLength(0);
});

async function catalog(page: Page, sold = false) {
  await setup(page, "accepted");
  await page.addInitScript(() => document.addEventListener("click", e => {
    if ((e.target as Element).closest('a[href*="wa.me"]')) e.preventDefault();
  }, true));
  await page.route("**/rest/v1/products?**", route => {
    const products = [row("vinilo-12-pulgadas-004"), { ...row("the-cult-sonic-temple"), genre: "Pop" }];
    if (sold) products[0].status = "sold";
    const slug = new URL(route.request().url()).searchParams.get("slug")?.slice(3);
    return route.fulfill({ json: slug ? products.find(p => p.slug === slug) : products });
  });
  await page.goto("/");
  await expect(page.locator(".product-card")).toHaveCount(2);
}

for (const mobile of [false, true]) test.describe(mobile ? "touch" : "desktop", () => {
  test.use({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, hasTouch: mobile });
  test("genre, search privacy, selection and detail", async ({ page }) => {
    await catalog(page);
    await expect.poll(() => views(page)).toHaveLength(1);
    const input = page.getByRole("textbox").first();
    const genre = async (name: string) => {
      if (mobile) await page.locator('[aria-haspopup="dialog"].mobile-filter').tap();
      await page.getByRole("button", { name, exact: true }).click();
    };
    await genre("Rock");
    await input.fill("  THE    Cult ");
    await expect.poll(() => events(page, "search_no_results")).toEqual([{ search_term: "the cult", genre: "Rock", results_count: 0 }]);
    await genre("Rock");
    await genre("Pop");
    await input.fill("saxon");
    await genre("Rock");
    await genre("Pop");
    if (mobile) await page.getByLabel("Quitar filtro Pop").click();
    else await genre("Todos");
    expect((await events(page, "filter_genre")).map(e => e.results_count)).toEqual([1, 1, 1, 0, 1]);
    await input.fill("123 456 7890");
    await page.waitForTimeout(1100);
    await input.fill("a@example.org");
    await page.waitForTimeout(1100);
    await input.fill("temporary");
    await input.clear();
    await input.pressSequentially("the cult");
    await page.waitForTimeout(1100);
    expect(await events(page, "search")).toHaveLength(1);
    const link = page.locator(".product-card .product-image-link");
    if (mobile) await link.tap();
    else await link.press("Enter");
    await expect.poll(() => events(page, "view_item")).toHaveLength(1);
    expect(await events(page, "select_item")).toMatchObject([{ items: [{ index: 0, item_id: "the-cult-sonic-temple" }] }]);
    await page.locator(".detail-actions a").click();
    await page.getByText("Agregar al carrito", { exact: true }).click();
    expect(await events(page, "whatsapp_click")).toMatchObject([{ contact_origin: "product_detail", items: [{ item_brand: "The Cult" }] }]);
    expect(await events(page, "add_to_cart")).toMatchObject([{ action_origin: "product_detail", value: 15000 }]);
  });

  test("cart transitions and WhatsApp contain no messages", async ({ page }) => {
    await catalog(page);
    await expect.poll(() => views(page)).toHaveLength(1);
    await page.locator(".floating-whatsapp").click();
    const close = page.getByLabel("Cerrar carrito");
    const open = page.getByLabel("Abrir carrito");
    await open.click();
    await expect(page.locator(".whatsapp-action")).not.toHaveAttribute("href");
    expect(await events(page, "view_cart")).toHaveLength(0);
    await close.click();
    for (let i = 0; i < 2; i++) {
      await page.getByRole("button", { name: "Agregar", exact: true }).first().click();
      if (!i) await close.click();
    }
    await page.locator(".whatsapp-action").click();
    const contacts = await events(page, "whatsapp_click");
    expect(contacts).toMatchObject([{ contact_origin: "homepage" }, { contact_origin: "cart", item_count: 2, value: 30000, currency: "ARS" }]);
    expect(contacts[1].items).toMatchObject([{ quantity: 1 }, { quantity: 1 }]);
    for (const event of ["purchase", "whatsapp_order_click", "whatsapp_product_click"]) {
      expect(await events(page, event)).toHaveLength(0);
    }
    expect(JSON.stringify(contacts)).not.toMatch(/wa.me|Hola Charly/);
    expect(await events(page, "add_to_cart")).toHaveLength(2);
    expect(await events(page, "select_item")).toHaveLength(0);
    await page.locator(".remove-button").first().click();
    expect(await events(page, "view_cart")).toHaveLength(2);
    expect(await events(page, "remove_from_cart")).toMatchObject([{ value: 15000 }]);
    await page.reload();
    await expect(page.locator(".product-card")).toHaveCount(2);
    await open.click();
    await page.locator(".remove-button").click();
    expect(await events(page, "view_cart")).toHaveLength(1);
    expect(await events(page, "remove_from_cart")).toHaveLength(1);
    expect(await events(page, "add_to_cart")).toHaveLength(0);
  });
});

test("blocked analytics leaves product and checkout usable", async ({ page }) => {
  await setup(page, "accepted");
  await page.route("**/analytics-preview.js", route => route.abort());
  await page.goto(query);
  await page.getByText("Agregar al carrito", { exact: true }).click();
  await expect(page.getByText("En carrito", { exact: true })).toBeDisabled();
  await expect(page.locator(".detail-actions a")).toHaveAttribute("href", /^https:\/\/wa.me/);
  expect(await views(page)).toHaveLength(0);
});

test("catalog click, positive search and cancellation on navigation", async ({ page }) => {
  await catalog(page, true);
  const input = page.getByRole("textbox").first();
  await input.fill("  SAXON ");
  await expect.poll(() => events(page, "search")).toEqual([{ search_term: "saxon", results_count: 1 }]);
  await input.fill("metal");
  await page.locator("a.small-buy").click();
  await expect.poll(() => events(page, "view_item")).toHaveLength(1);
  await page.waitForTimeout(1050);
  expect(await events(page, "search")).toHaveLength(1);
  expect(await events(page, "select_item")).toHaveLength(1);
});

for (const width of [390, 1440]) test("catalog exposure and batches " + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await setup(page, "accepted");
  const products = Array.from({ length: 51 }, (_, i) => ({
    ...row("record-" + i), title: "Album " + i, genre: i === 50 ? "Pop" : "Rock", featured: i < 2
  }));
  await page.route("**/rest/v1/products?**", route => route.fulfill({ json: products }));
  await page.goto("/");
  const cards = page.locator(".product-card");
  const more = page.getByRole("button", { name: "Ver más discos" });
  await expect(cards).toHaveCount(24);
  await expect(page.getByText(/discos en catálogo/i)).toHaveCount(0);
  const input = page.getByLabel("Buscar artista, título o género");
  if (width === 390) await expect(page.locator(".search-field")).toHaveCSS("background-color", "rgb(242, 232, 213)");
  const exposed = async (index: number) => (await events(page, "view_item_list")).filter(e =>
    e.item_list_id === "catalog" && (e.items as {index:number}[])[0].index === index);
  expect(await exposed(23)).toHaveLength(0);
  await cards.last().evaluate(el => el.scrollIntoView({block:"center"}));
  await expect.poll(() => exposed(23)).toHaveLength(1);
  await more.click();
  await expect(cards).toHaveCount(48);
  await more.click();
  await expect(cards).toHaveCount(51);
  await expect(more).toHaveCount(0);
  await cards.nth(23).evaluate(el => el.scrollIntoView({block:"center"}));
  await expect.poll(() => exposed(23)).toHaveLength(1);
  await input.fill("Album 50");
  await expect(cards).toHaveCount(1);
  await cards.first().scrollIntoViewIfNeeded();
  await expect.poll(() => exposed(0)).toContainEqual(expect.objectContaining({
    items: [expect.objectContaining({item_id:"record-50", item_list_id:"catalog", index:0})]
  }));
  await input.fill("");
  await expect(cards).toHaveCount(24);
  await more.click();
  if (width === 390) await page.getByRole("button", {name:"Filtros", exact:true}).click();
  await page.getByRole("button", {name:"Rock", exact:true}).click();
  await expect(cards).toHaveCount(24);
  await expect(more).toBeVisible();
});

test("featured rotation, return and single selection share list identity", async ({ page }) => {
  await setup(page, "accepted");
  const products = [row("the-cult-sonic-temple"), row("vinilo-12-pulgadas-004")].map(p => ({...p, featured:true}));
  await page.route("**/rest/v1/products?**", route => {
    const slug = new URL(route.request().url()).searchParams.get("slug")?.slice(3);
    return route.fulfill({json: slug ? products.find(p => p.slug === slug) : products});
  });
  await page.goto("/");
  const link = page.locator(".featured-record");
  await link.scrollIntoViewIfNeeded();
  const seen = async () => (await events(page, "view_item_list")).filter(e => e.item_list_id === "featured");
  await expect.poll(seen).toHaveLength(2);
  await page.getByLabel("Disco destacado anterior").click();
  await expect(link).toHaveAttribute("data-list-index", "0");
  expect(await seen()).toHaveLength(2);
  const first = (await seen())[0];
  await link.click();
  await expect.poll(() => events(page, "select_item")).toEqual([first]);
  await expect(page).toHaveURL(/producto/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await link.scrollIntoViewIfNeeded();
  await expect.poll(seen).toHaveLength(3);
});

for (const host of ["127.0.0.1", "localhost"]) test("preview only on " + host, async ({ page }) => {
  await setup(page, "accepted");
  const google: string[] = [];
  page.on("request", req => { if (/googletagmanager|google-analytics/.test(req.url())) google.push(req.url()); });
  await page.goto("http://" + host + ":3000/");
  await expect.poll(() => views(page)).toHaveLength(1);
  expect(google).toEqual([]);
});
