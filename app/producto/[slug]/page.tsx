import { readFileSync } from "node:fs";
import { ProductLookup } from "@/components/ProductLookup";
import { productSchema } from "@/lib/product-schema";
import { mapProductRecord, type ProductQueryRow } from "@/lib/supabase/products";
import { getProductShareUrl, historicalRoutes } from "@/lib/product-links";
import { productPageTitle } from "@/lib/page-titles";
import type { Product } from "@/types/product";

let catalog: Map<string, Product> | undefined;
function snapshot() {
  if (!catalog) {
    const rows: ProductQueryRow[] = process.env.NEXT_PUBLIC_SEO_ROUTES
      ? JSON.parse(readFileSync(".local/seo-catalog.json", "utf8")) : [];
    catalog = new Map(rows.map(row => {
      const p = mapProductRecord(row);
      const product: Product = {
        id: p.id, slug: p.slug, artist: p.artist, title: p.title, album: p.album,
        description: p.description, genre: p.genre, country: p.country, year: p.year,
        label: p.label, format: p.format, mediaCondition: p.mediaCondition,
        sleeveCondition: p.sleeveCondition, price: p.price, currency: p.currency,
        stock: p.stock, status: p.status, isNew: p.isNew, photos: p.photos
      };
      return [row.slug, product];
    }));
  }
  return catalog;
}

export function generateStaticParams() {
  return Array.from(new Set([...historicalRoutes, ...snapshot().keys()]), slug => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const product = snapshot().get((await params).slug);
  if (!product) return { robots: { index: false }, title: "Disco | LADO A DISCOS" };
  const title = productPageTitle(product);
  const description = [product.artist, product.title || product.album, product.genre, product.country,
    product.year, "Disco " + product.mediaCondition, "Tapa " + product.sleeveCondition,
    product.description].filter(Boolean).join(" · ").slice(0, 180);
  const url = getProductShareUrl(product);
  const images = product.photos.slice(0, 1);
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, images, type: "website", siteName: "LADO A DISCOS" },
    twitter: { card: "summary_large_image", title, description, images }
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = snapshot().get(slug);
  return <>
    {product && <script type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: productSchema(product, getProductShareUrl(product)) }} />}
    <ProductLookup key={slug} slug={slug} initial={product} />
  </>;
}
