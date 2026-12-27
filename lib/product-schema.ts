import type { Product } from "@/types/product";

export function productSchema(product: Product, url: string) {
  const p = product;
  const condition = typeof p.isNew === "boolean" ? (p.isNew ? "NewCondition" : "UsedCondition") : undefined;
  const available = p.status === "published" && p.stock > 0;
  const schema = {
    "@context": "https://schema.org", "@type": "Product",
    name: p.artist + " - " + (p.title.trim() || p.album.trim()),
    brand: { "@type": "Brand", name: p.artist },
    sku: p.id, url,
    image: p.photos.length ? p.photos.map(src => new URL(src, url).href) : undefined,
    description: p.description?.trim() || [p.artist, p.title || p.album, p.genre, p.year].filter(Boolean).join(" · "),
    offers: Number.isFinite(p.price) && p.price > 0 && p.currency ? {
      "@type": "Offer", url, price: p.price, priceCurrency: p.currency,
      availability: Number.isFinite(p.stock) ? "https://schema.org/" + (available ? "InStock" : "OutOfStock") : undefined,
      itemCondition: condition && "https://schema.org/" + condition
    } : undefined
  };
  return JSON.stringify(schema).replaceAll("<", "\\u003c");
}
