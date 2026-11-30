import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { chromium } from "@playwright/test";
import sharp from "sharp";
const source = await readFile("lib/thumbnails.ts", "utf8");
const compiled = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const photo = (await readFile("public/products/IMG_2273.jpg")).toString("base64");
  const results = await page.evaluate(async ({ compiled, photo }) => {
    const exports = {};
    new Function("exports", compiled)(exports);
    const bytes = Uint8Array.from(atob(photo), c => c.charCodeAt(0));
    const variants = await exports.generateThumbnails(new File([bytes], "photo.jpg", { type: "image/jpeg" }));
    const values = [];
    for (const {size, blob} of variants) {
      const bitmap = await createImageBitmap(blob);
      values.push({size, width: bitmap.width, height: bitmap.height, type: blob.type, bytes: blob.size});
      bitmap.close();
    }
    const small = document.createElement("canvas");
    small.width = 40; small.height = 20;
    const blob = await new Promise(resolve => small.toBlob(resolve));
    const tiny = await exports.generateThumbnails(new File([blob], "small.png", {type:"image/png"}));
    const bitmap = await createImageBitmap(tiny[0].blob);
    const smallSize = [bitmap.width, bitmap.height];
    bitmap.close();
    let rejected = false;
    try { await exports.generateThumbnails(new File(["invalid"], "bad.jpg")); } catch { rejected = true; }
    return { values, smallSize, rejected, legacy: exports.thumbnailUrl({photos:["/old.jpg"]},640) };
  }, { compiled, photo });
  assert.deepEqual(results.smallSize, [40,20]);
  assert.equal(results.rejected, true);
  assert.equal(results.legacy, "/old.jpg");
  for (const value of results.values) {
    assert.equal(value.type, "image/webp");
    assert.equal(Math.max(value.width,value.height), value.size);
    assert.ok(value.bytes > 0);
  }
  for (const size of [640,160,1200]) {
    const output = await sharp(Buffer.from(photo,"base64")).rotate().resize({width:size,height:size,fit:"inside",withoutEnlargement:true}).webp({quality:size===1200?82:80}).toBuffer();
    const metadata = await sharp(output).metadata();
    assert.equal(metadata.format,"webp");
    assert.equal(Math.max(metadata.width,metadata.height),size);
  }
  console.log("PASS browser WebP, sizes, no enlargement, corrupt input, legacy fallback and Sharp conversion", results.values);
} finally { await browser.close(); }
