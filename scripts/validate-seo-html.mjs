import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const rows = JSON.parse(readFileSync(".local/seo-catalog.json", "utf8"));
const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
for (const row of rows) {
  const path = "/producto/" + row.slug + "/";
  const html = readFileSync("out" + path + "index.html", "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const name = escape(row.title.trim() || row.album.trim());
  for (const expected of ["<title>" + escape(row.artist.trim()) + " - " + name, "<h1>" + name + "</h1>",
    'name="description" content="', 'rel="canonical" href="https://www.ladoadiscos.com' + base + path + '"',
    'property="og:title"', 'class="detail-price"', 'class="detail-status-grid"']) {
    assert(html.includes(expected), row.slug + ": missing " + expected);
  }
  if (row.product_images.length) assert(html.includes('property="og:image"'), row.slug);
}
console.log("Verified static product pages:", rows.length);
