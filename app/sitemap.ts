import { siteUrl } from "@/lib/product-links";
import { publicAsset } from "@/lib/assets";

export const dynamic = "force-static";

export default function sitemap() {
  const slugs: string[] = JSON.parse(process.env.NEXT_PUBLIC_SEO_ROUTES || "[]");
  return ["/", ...slugs.map(slug => `/producto/${encodeURIComponent(slug)}/`)]
    .map(path => ({ url: siteUrl + publicAsset(path) }));
}
