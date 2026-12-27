// Offline fixture server. Exercise the real catalog reader and Next export without writing to Supabase.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sample = {
  artist: "Frank Sinatra", title: "That's Life", album: "", description: "Rock & Jazz </script> <especial>",
  genre: "Jazz", year: 1966, country: "Argentina", format: "LP", label: "",
  price: 15000, currency: "ARS", media_condition: "VG", sleeve_condition: "VG",
  stock: 1, status: "published", visible_in_main_list: true, is_new: false,
  product_images: [{ storage_path: "demo/cover.jpg", sort_order: 0, id: "img" }]
};
const rows = [
  { ...sample, id: "1", slug: "frank-sinatra-that-s-life-1794452830383" },
  { ...sample, id: "2", slug: "vinilo-12-pulgadas-006", artist: "Al Jolson", title: "Los 20 Grandes Éxitos",
    year: null, stock: 0, status: "sold", product_images: [], description: "" },
  { ...sample, id: "3", slug: "nuevo", artist: "Dúo & Banda", title: "A < B", media_condition: "Nuevo", is_new: true }
];
const server = createServer((req, res) => {
  if (!req.url.startsWith("/rest/v1/products?")) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": "application/json", "Content-Range": `0-${rows.length-1}/${rows.length}` });
  res.end(JSON.stringify(rows));
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + server.address().port,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "offline-fixture", NEXT_PUBLIC_BASE_PATH: "", GITHUB_PAGES: "true" };
async function run(file) {
  const child = spawn(process.execPath, [file], { env, stdio: "inherit", windowsHide: true });
  const [code] = await once(child, "exit");
  assert.equal(code, 0, file);
}
try {
  for (let i = 0; i < 2; i++) {
    await run("scripts/build-seo.mjs");
    await run("scripts/validate-seo-html.mjs");
    const xml = readFileSync("out/sitemap.xml", "utf8");
    assert.equal(xml.includes("/nuevo/"), i === 0);
    assert.equal(xml.includes("/alta/"), i === 1);
    rows[2] = { ...rows[2], id: "4", slug: "alta" };
  }
  await run("scripts/test-seo-admin.mjs");
} finally { server.close(); }
