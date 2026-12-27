import { Storefront } from "@/components/Storefront";
import { publicAsset } from "@/lib/assets";
import { siteUrl } from "@/lib/product-links";

export const metadata = { alternates: { canonical: siteUrl + publicAsset("/") } };

export default function Home() {
  return <Storefront />;
}
