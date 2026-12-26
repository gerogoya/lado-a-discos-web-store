import { publicAsset } from "@/lib/assets";

// Preserve previously exported URLs without embedding old product data.
export const historicalRoutes = Array.from({ length: 53 }, (_, i) =>
  "vinilo-12-pulgadas-" + String(i + 1).padStart(3, "0"));
const staticSlugs = new Set<string>([...historicalRoutes, ...JSON.parse(process.env.NEXT_PUBLIC_SEO_ROUTES || "[]")]);
export const siteUrl = "https://www.ladoadiscos.com";

export function getProductDetailHref(product: { slug: string }) {
  return staticSlugs.has(product.slug)
    ? `/producto/${encodeURIComponent(product.slug)}/`
    : `/producto/?slug=${encodeURIComponent(product.slug)}`;
}

export function getProductShareUrl(product: { slug: string }, origin = siteUrl) {
  return new URL(publicAsset(getProductDetailHref(product)), origin).href;
}
