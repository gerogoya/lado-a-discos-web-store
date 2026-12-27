import { siteUrl } from "@/lib/product-links";
import { publicAsset } from "@/lib/assets";

export const dynamic = "force-static";

export default function robots() {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: siteUrl + publicAsset("/sitemap.xml") };
}
