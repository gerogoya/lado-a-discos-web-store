import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";

export async function readCatalog(client) {
  const rows = [];
  const seen = new Set();
  let total;
  for (;;) {
    const { data, error, count } = await client.from("products")
      .select("id,slug,artist,title,album,description,year,genre,country,format,label,price,currency,media_condition,sleeve_condition,stock,status,visible_in_main_list,is_new,product_images(id,storage_path,sort_order,alt_text,product_id,created_at)", { count: "exact" })
      .eq("visible_in_main_list", true).in("status", ["published", "reserved", "sold"])
      .order("id").range(rows.length, rows.length + 499);
    if (error) throw new Error(error.message);
    total ??= count;
    if (!Array.isArray(data) || !Number.isInteger(count) || total !== count ||
        rows.length + data.length > total || (!data.length && rows.length < total))
      throw new Error("Incomplete public catalog");
    for (const row of data) {
      if (!row.visible_in_main_list || !["published","reserved","sold"].includes(row.status) ||
          !/^[a-z0-9_-]+$/i.test(row.slug) || !row.slug || seen.has(row.slug) ||
          !row.artist?.trim() || row.artist.trim() === "Artista por completar" ||
          !(row.title?.trim() || row.album?.trim())) throw new Error("Invalid public product: " + row.id);
      seen.add(row.slug);
      rows.push(row);
    }
    if (rows.length === total) return rows;
  }
}

export async function prepareCatalog() {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const rows = await readCatalog(client);
  await mkdir(".local", { recursive: true });
  await writeFile(".local/seo-catalog.json", JSON.stringify(rows));
  console.log("Public SEO records:", rows.length);
  return rows.map(row => row.slug);
}
