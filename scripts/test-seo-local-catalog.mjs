// QA only. The database, normal export and production build are never modified.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createClient } from "@supabase/supabase-js";
import { localSupabase, projectRoot } from "./local-supabase.mjs";
import { readCatalog } from "./seo-catalog.mjs";

const config = localSupabase();
const api = new URL(config.API_URL);
const key = config.PUBLISHABLE_KEY || config.ANON_KEY;
const changes = [];
async function fixtureFetch(input, init) {
  const url = new URL(input);
  if (url.origin !== api.origin || url.pathname !== "/rest/v1/products" || init.method !== "GET")
    throw new Error("Only local catalog reads are allowed");
  const response = await fetch(url, { ...init, redirect: "error" });
  if (!response.ok) return response;
  const products = await response.json();
  for (const product of products) {
    const artist = product.artist?.trim() === "Artista por completar";
    const title = /^Vinilo 12 pulgadas #\d+$/.test(product.title?.trim());
    if (!artist && !title) continue;
    changes.push({ slug: product.slug, artist, title });
    if (artist) product.artist = "Artista QA " + product.slug;
    if (title) product.title = "Disco QA " + product.slug;
  }
  return Response.json(products, { headers: { "Content-Range": response.headers.get("content-range") } });
}

const client = createClient(api.href, key, {
  auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fixtureFetch }
});
const rows = await readCatalog(client);
if (!rows.length) throw new Error("Empty local catalog");
const root = join(projectRoot, ".local");
mkdirSync(root, { recursive: true });
const cwd = mkdtempSync(join(root, "qa-seo-"));
console.log("QA only:", cwd);
for (const file of ["app", "components", "types", "lib", "public", "package.json", "tsconfig.json"])
  cpSync(join(projectRoot, file), join(cwd, file), { recursive: true });
// Resolve installed dependencies from the parent project, keeping build outputs isolated.
writeFileSync(join(cwd, "next.config.mjs"), `
  import config from "../../next.config.mjs";
  export default async phase => {
    const options = await config(phase);
    return { ...options, turbopack: { root: options.outputFileTracingRoot } };
  };
`);
mkdirSync(join(cwd, ".local"));
writeFileSync(join(cwd, ".local/seo-catalog.json"), JSON.stringify(rows));
writeFileSync(join(cwd, "qa-changes.json"), JSON.stringify(changes, null, 2));
console.log("Products:", rows.length, "QA artists:", changes.filter(c => c.artist).length,
  "QA titles:", changes.filter(c => c.title).length);
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", GITHUB_PAGES: "true",
  NEXT_PUBLIC_BASE_PATH: "", NEXT_PUBLIC_SUPABASE_URL: config.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SEO_BUILD_ROUTES: JSON.stringify(rows.map(r => r.slug)) };
function run(...args) {
  const result = spawnSync(process.execPath, args, { cwd, env, windowsHide: true, stdio: "inherit" });
  if (result.status !== 0) throw result.error || new Error("Failed: " + args[0]);
}
run(createRequire(import.meta.url).resolve("next/dist/bin/next"), "build");
run(join(projectRoot, "scripts/validate-seo-html.mjs"));
run(join(projectRoot, "scripts/test-seo-admin.mjs"));
const xml = readFileSync(join(cwd, "out/sitemap.xml"), "utf8");
console.log("QA sitemap entries:", xml.match(/<loc>/g)?.length);
