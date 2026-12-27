"use client";

import { useSearchParams } from "next/navigation";
import { ProductLookup } from "@/components/ProductLookup";
import { getProductShareUrl } from "@/lib/product-links";

export function ProductQueryPage() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug")?.trim() || undefined;

  const exported = slug && (JSON.parse(process.env.NEXT_PUBLIC_SEO_ROUTES || "[]") as string[]).includes(slug);
  return <>
    {exported && <link rel="canonical" href={getProductShareUrl({ slug })} />}
    <ProductLookup slug={slug} />
  </>;
}
