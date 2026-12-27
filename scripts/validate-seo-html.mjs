import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const rows = JSON.parse(readFileSync(".local/seo-catalog.json", "utf8"));
const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
const root = "https://www.ladoadiscos.com" + base;
const xml = readFileSync("out/sitemap.xml", "utf8");
const locations = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
assert.deepEqual(locations.sort(), [root + "/", ...rows.map(r => root + "/producto/" + r.slug + "/")].sort());
assert.equal(locations.length, new Set(locations).size);
assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
assert(readFileSync("out/index.html", "utf8").includes('rel="canonical" href="' + root + '/"'));
const robots = readFileSync("out/robots.txt", "utf8");
assert(robots.includes("Sitemap: " + root + "/sitemap.xml"));
assert(!robots.includes("Disallow:"));
const admin = readdirSync("out/admin", { recursive: true }).filter(file => file.endsWith(".html"));
assert(admin.length);
for (const file of admin) assert.match(readFileSync("out/admin/" + file, "utf8"), /name="robots" content="noindex/);
for (const row of rows) {
  const path = "/producto/" + row.slug + "/";
  const raw = readFileSync("out" + path + "index.html", "utf8");
  const ld = JSON.parse(raw.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1] ?? "null");
  assert.equal(ld["@type"], "Product");
  assert.equal(ld.url, root + path);
  assert.equal(ld.sku, row.id);
  assert.equal(ld.brand.name, row.artist);
  if (row.product_images.length) assert.match(ld.image[0], /^https?:\/\//);
  if (row.price > 0 && row.currency) {
    assert.equal(ld.offers.url, ld.url);
    assert.equal(ld.offers.price, Number(row.price));
    assert.equal(ld.offers.priceCurrency, row.currency);
    if (typeof row.is_new === "boolean") {
      assert.equal(ld.offers.itemCondition, "https://schema.org/" + (row.is_new ? "NewCondition" : "UsedCondition"));
    }
    assert.equal(ld.offers.availability, "https://schema.org/" + (row.status === "published" && row.stock > 0 ? "InStock" : "OutOfStock"));
  }
  const html = raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.equal(html.match(/rel="canonical"/g)?.length, 1);
  assert(!html.includes('name="robots" content="noindex'));
  const name = escape(row.title.trim() || row.album.trim());
  for (const expected of ["<title>" + escape(row.artist.trim()) + " - " + name, "<h1>" + name + "</h1>",
    'name="description" content="', 'rel="canonical" href="https://www.ladoadiscos.com' + base + path + '"',
    'property="og:title"', 'class="detail-price"', 'class="detail-status-grid"']) {
    assert(html.includes(expected), row.slug + ": missing " + expected);
  }
  if (row.product_images.length) assert(html.includes('property="og:image"'), row.slug);
}
console.log("Verified static product pages:", rows.length);
