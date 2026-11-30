import { createClient } from "@supabase/supabase-js";
import { readFile, readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("../", import.meta.url));
const productsDir = join(rootDir, "public", "products");
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucketName = "product-images";

const genres = ["Rock", "Rock nacional", "Jazz", "Tango", "Pop", "Funk / Soul", "Disco", "Progresivo"];
const countries = ["Argentina", "Estados Unidos", "Reino Unido", "Brasil", "España", "Alemania", "Italia"];
const mediaConditions = ["NM", "EX", "VG+", "VG"];
const sleeveConditions = ["EX", "VG+", "VG", "G"];

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(supabaseUrl).hostname) && !process.argv.includes("--allow-remote")) {
  throw new Error("El destino es Supabase Cloud. Para datos de prueba locales usá npm run db:seed:local. La carga remota requiere --allow-remote.");
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false
  }
});

const imageFiles = (await readdir(productsDir))
  .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
  .sort((firstFile, secondFile) => firstFile.localeCompare(secondFile, "en", { numeric: true }));

const { count, error: countError } = await supabase.from("products")
  .select("id", { count: "exact", head: true }).eq("featured", true);
if (countError) throw countError;
let featuredSlots = Math.max(0, 5 - (count ?? 5));
let created = 0;
let preserved = 0;
const optionCache = new Map();

async function catalogOption(kind, name) {
  const normalized = name.trim().replace(/\s+/g, " ").toLowerCase();
  const cacheKey = `${kind}:${normalized}`;
  if (optionCache.has(cacheKey)) return optionCache.get(cacheKey);
  const find = () => supabase.from("catalog_options").select("id, active")
    .eq("kind", kind).eq("normalized_name", normalized).maybeSingle();
  let { data, error } = await find();
  if (error) throw error;
  if (!data) {
    const result = await supabase.from("catalog_options").insert({ kind, name })
      .select("id, active").single();
    if (result.error?.code === "23505") ({ data, error } = await find());
    else ({ data, error } = result);
    if (error) throw error;
  }
  if (!data?.active) throw new Error(`La opción ${kind}: ${name} está desactivada. Revisala en Admin antes de cargar datos de ejemplo.`);
  optionCache.set(cacheKey, data.id);
  return data.id;
}

for (const [index, file] of imageFiles.entries()) {
  const itemNumber = index + 1;
  const isNew = itemNumber % 17 === 0;
  const slug = `vinilo-12-pulgadas-${String(itemNumber).padStart(3, "0")}`;
  const artist = itemNumber === 2 ? "Rick Wakeman" : "Artista por completar";
  const title = itemNumber === 2 ? "Mitos y leyendas del Rey Arturo" : `Vinilo 12 pulgadas #${String(itemNumber).padStart(2, "0")}`;
  const album = itemNumber === 2 ? "Mitos y leyendas del Rey Arturo" : "Album por completar";
  const productPayload = {
    slug,
    artist,
    title,
    album,
    description: "",
    year: 1970 + (index % 25),
    genre: genres[index % genres.length],
    country: countries[index % countries.length],
    format: "LP",
    needs_review: true,
    price: 26000 + itemNumber * 1400,
    currency: "ARS",
    status: "published",
    media_condition: isNew ? "M" : mediaConditions[index % mediaConditions.length],
    sleeve_condition: isNew ? "M" : sleeveConditions[index % sleeveConditions.length],
    stock: 1,
    is_new: isNew,
    visible_in_main_list: true,
    featured: index < 5 && featuredSlots > 0
  };

  // Preserve Admin edits. INSERT triggers run before upsert conflict resolution.
  const { data: existing, error: lookupError } = await supabase.from("products")
    .select("id, title, artist").eq("slug", slug).maybeSingle();
  if (lookupError) throw lookupError;
  let product = existing;
  if (!product) {
    for (const kind of ["artist", "genre", "country", "format", "media_condition", "sleeve_condition"]) {
      productPayload[`${kind}_id`] = await catalogOption(kind, productPayload[kind]);
    }
    const result = await supabase.from("products").insert(productPayload)
      .select("id, title, artist").single();
    if (result.error) throw result.error;
    product = result.data;
    if (productPayload.featured) featuredSlots--;
    created++;
  } else {
    preserved++;
  }
  const { data: images, error: imagesError } = await supabase.from("product_images")
    .select("id").eq("product_id", product.id).limit(1);
  if (imagesError) throw imagesError;
  if (images.length) {
    console.log(`Preserved ${slug}: existing product and gallery.`);
    continue;
  }

  const storagePath = `seed/${file}`;
  const fileBuffer = await readFile(join(productsDir, file));
  const { error: uploadError } = await supabase.storage.from(bucketName).upload(storagePath, fileBuffer, {
    contentType: getContentType(file),
    upsert: true
  });

  if (uploadError) {
    throw uploadError;
  }

  const { error: imageError } = await supabase.from("product_images").upsert(
    {
      product_id: product.id,
      storage_path: storagePath,
      alt_text: `${product.artist} - ${product.title}`,
      sort_order: 0
    },
    { onConflict: "storage_path" }
  );

  if (imageError) {
    throw imageError;
  }

  console.log(`Seeded ${slug}: ${file}`);
}

console.log(`Seed complete: ${created} created, ${preserved} preserved.`);

function getContentType(fileName) {
  const extension = extname(fileName).toLowerCase();

  if (extension === ".png") {
    return "image/png";
  }

  if (extension === ".webp") {
    return "image/webp";
  }

  return "image/jpeg";
}
