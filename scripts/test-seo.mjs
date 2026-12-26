import test from "node:test";
import assert from "node:assert/strict";
import { readCatalog } from "./seo-catalog.mjs";
import { handle } from "../supabase/functions/catalog-seo/handler.js";

function catalog(...pages) {
  return {
    from() { return this; }, select() { return this; }, eq() { return this; },
    in() { return this; }, order() { return this; }, range() { return pages.shift(); }
  };
}
test("Empty response is distinct from missing data, errors and truncation", async () => {
  assert.deepEqual(await readCatalog(catalog({ data: [], count: 0 })), []);
  for (const response of [{ error: { message: "failed" } }, { data: null }, { data: [], count: 1 }])
    await assert.rejects(readCatalog(catalog(response)));
});
test("Pagination and public visibility", async () => {
  const row = { slug: "a", title: "Disc", artist: "Band", status: "published", visible_in_main_list: true };
  const one = { data: [row], count: 2 };
  assert.equal((await readCatalog(catalog(one, { data: [{ ...row, slug: "b" }], count: 2 }))).length, 2);
  await assert.rejects(readCatalog(catalog(one, one)));
  for (const patch of [{status:"draft"}, {visible_in_main_list:false}, {artist:"Artista por completar"}])
    await assert.rejects(readCatalog(catalog({ data: [{ ...row, ...patch }], count: 1 })));
});

function simulate({ admin = true, reserve = true, ok = true, callback } = {}) {
  const calls = [];
  const request = new Request("https://example.org", { method: "POST",
    headers: callback ? { "x-seo-callback": callback } : { authorization: "Bearer session" },
    body: JSON.stringify({ action: "success", ticket: "test", ref: "gfg/sprint-11" }) });
  const env = key => key === "SUPABASE_URL" ? "https://example.org" : "mock";
  const send = async (url, options) => {
    const body = JSON.parse(options.body);
    if (url.endsWith("is_admin")) {
      assert.equal(options.headers.Authorization, "Bearer session");
      return Response.json(admin);
    }
    if (url.endsWith("dispatches")) {
      calls.push(body.ref);
      return new Response(null, { status: ok ? 204 : 403 });
    }
    calls.push(body.action);
    return Response.json(body.action !== "reserve" || reserve);
  };
  return handle(request, env, send).then(response => [response.status, calls]);
}
test("Only admins may dispatch, and only on main", async () => {
  assert.deepEqual(await simulate({ admin: false }), [403, []]);
  assert.deepEqual(await simulate({ reserve: false }), [409, ["reserve"]]);
  assert.deepEqual(await simulate(), [202, ["reserve", "main", "accept"]]);
  assert.deepEqual(await simulate({ ok: false }), [502, ["reserve", "main", "reject"]]);
});
test("Only authenticated workflow callback confirms publication", async () => {
  assert.deepEqual(await simulate({ callback: "invalid" }), [403, []]);
  assert.deepEqual(await simulate({ callback: "mock" }), [200, ["success"]]);
});
