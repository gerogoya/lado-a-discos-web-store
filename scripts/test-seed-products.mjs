import assert from "node:assert/strict";
const products = [];
const options = [];
const images = [];
let uploads = 0;
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const method = init.method || "GET";
  const reply = (data, status = 200, headers = {}) => new Response(method === "HEAD" ? null : JSON.stringify(data), {status, headers: {"Content-Type":"application/json", ...headers}});
  if (url.pathname.startsWith("/storage/")) { uploads++; return reply({Key:"ok"}); }
  if (url.pathname.endsWith("/catalog_options")) {
    if (method === "POST") {
      const payload = JSON.parse(init.body);
      const row = {...payload, id: "option-"+options.length, active:true, normalized_name:payload.name.trim().replace(/\s+/g," ").toLowerCase()};
      options.push(row);
      return reply(row,201);
    }
    return reply(options.filter(p=>p.kind===url.searchParams.get("kind")?.slice(3) && p.normalized_name===url.searchParams.get("normalized_name")?.slice(3)));
  }
  if (url.pathname.endsWith("/products")) {
    if (method === "HEAD") return reply(null,200,{"content-range":"0-0/"+products.filter(p=>p.featured).length});
    if (method === "POST") {
      const payload = JSON.parse(init.body);
      assert.ok(!products.some(p=>p.slug===payload.slug), "Must not overwrite existing products");
      assert.ok(!payload.featured || products.filter(p=>p.featured).length<5, "Featured limit");
      for(const kind of ["artist","genre","country","format","media_condition","sleeve_condition"]) {
        assert.ok(options.some(o=>o.id===payload[kind+"_id"] && o.kind===kind && o.active), "Valid catalog option: "+kind);
      }
      const row = {...payload,id:String(products.length+1)};
      products.push(row);
      return reply(row,201);
    }
    assert.equal(method,"GET");
    return reply(products.filter(p=>p.slug===url.searchParams.get("slug")?.slice(3)));
  }
  if (url.pathname.endsWith("/product_images")) {
    if (method === "POST") { images.push({...JSON.parse(init.body),id:String(images.length+1)}); return reply(null,201); }
    return reply(images.filter(p=>p.product_id===url.searchParams.get("product_id")?.slice(3)).slice(0,1));
  }
  throw new Error("Unexpected request");
};
const originalLog=console.log;
console.log=()=>{};
try {
  await import("./seed-supabase-products.mjs?first");
  assert.equal(products.filter(p=>p.featured).length,5);
  assert.ok(products.every(p=>p.visible_in_main_list));
  const count=products.length;
  products[0].title="Edited title";
  products[0].price=123;
  const snapshot=JSON.stringify(products);
  const initialUploads=uploads;
  const initialOptions=options.length;
  await import("./seed-supabase-products.mjs?second");
  assert.equal(JSON.stringify(products),snapshot);
  assert.equal(uploads,initialUploads);
  assert.equal(options.length,initialOptions);
  images.pop();
  await import("./seed-supabase-products.mjs?repair");
  assert.equal(products.length,count);
  assert.equal(images.length,count);
  assert.equal(uploads,initialUploads+1);
  products.length=0; images.length=0;
  for(let i=0;i<5;i++) products.push({id:"custom-"+i,slug:"custom-"+i,featured:true});
  await import("./seed-supabase-products.mjs?full");
  assert.equal(products.filter(p=>p.featured).length,5);
  products.length=0; images.length=0;
  options.find(o=>o.kind==="artist").active=false;
  await assert.rejects(import("./seed-supabase-products.mjs?inactive"), /desactivada/);
  assert.equal(products.length,0);
  assert.equal(options.find(o=>o.kind==="artist").active,false);
} finally {console.log=originalLog;}
console.log("PASS: empty seed, rerun preserves edits/gallery, partial image recovery, five existing featured products.");
