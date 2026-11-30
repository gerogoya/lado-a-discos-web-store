import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
const apply = process.argv.includes("--apply");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Configurar NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el entorno.");
const client = createClient(url, key, { auth: { persistSession: false } });
const bucket = client.storage.from("product-images");
let cursor = "";
const report = { mode: apply ? "apply" : "dry-run", images: 0, generated: 0, skipped: 0, errors: 0, pending: 0, originalBytes: 0, thumbnailBytes: 0 };
while (true) {
  let query = client.from("product_images").select("id,storage_path").order("id").limit(100);
  if (cursor) query = query.gt("id", cursor);
  const { data, error } = await query;
  if (error) throw new Error("No se pudo leer el inventario de imágenes.");
  if (!data.length) break;
  for (const row of data) {
    report.images++;
    try {
      const paths = [640, 160, 1200].map(size => ({size, path: row.storage_path + ".thumb-v1-" + size + ".webp"}));
      const missing = [];
      for (const variant of paths) {
        const slash = variant.path.lastIndexOf("/");
        const { data: entries, error: listError } = await bucket.list(variant.path.slice(0, slash), { search: variant.path.slice(slash + 1), limit: 100 });
        if (listError) throw listError;
        if (entries.some(entry => entry.name === variant.path.slice(slash + 1))) report.skipped++;
        else missing.push(variant);
      }
      report.pending += missing.length;
      if (!apply) { console.log(JSON.stringify({ id: row.id, pending: missing.length })); continue; }
      if (!missing.length) continue;
      const { data: source, error: downloadError } = await bucket.download(row.storage_path);
      if (downloadError) throw downloadError;
      const bytes = Buffer.from(await source.arrayBuffer());
      report.originalBytes += bytes.length;
      for (const variant of missing) {
        const output = await sharp(bytes).rotate().resize({ width: variant.size, height: variant.size, fit: "inside", withoutEnlargement: true }).webp({ quality: variant.size === 1200 ? 82 : 80 }).toBuffer();
        const { data: current, error: checkError } = await client.from("product_images").select("storage_path").eq("id", row.id).maybeSingle();
        if (checkError || current?.storage_path !== row.storage_path) throw new Error("La imagen cambió durante la conversión.");
        const { error: uploadError } = await bucket.upload(variant.path, output, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
        if (uploadError) throw uploadError;
        report.generated++;
        report.thumbnailBytes += output.length;
        console.log(JSON.stringify({ id: row.id, size: variant.size, bytes: output.length }));
      }
    } catch { report.errors++; console.error(JSON.stringify({ id: row.id, error: "Conversión incompleta; revisar permisos, formato o cambios concurrentes y reintentar." })); }
  }
  cursor = data.at(-1).id;
}
await mkdir(".local/image-audit", {recursive:true});
await writeFile(`.local/image-audit/thumbnails-${apply ? "apply" : "dry-run"}.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify(report, null, 2));
if (report.errors) process.exitCode = 1;
