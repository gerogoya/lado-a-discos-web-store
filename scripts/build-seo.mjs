import nextEnv from "@next/env";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { prepareCatalog } from "./seo-catalog.mjs";

nextEnv.loadEnvConfig(process.cwd());
const routes = await prepareCatalog();
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [next, "build", ...process.argv.slice(2)], {
  stdio: "inherit", windowsHide: true,
  env: { ...process.env, SEO_BUILD_ROUTES: JSON.stringify(routes) }
});
process.exitCode = result.status ?? 1;
