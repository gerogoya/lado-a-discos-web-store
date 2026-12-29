import { useCallback, useEffect, useRef } from "react";
import { commerce, enabled, track } from "@/lib/analytics";
import type { Product } from "@/types/product";

export function useListAnalytics(list: "catalog" | "featured", products: Product[], context: string, slide?: number) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());
  useEffect(() => { seen.current.clear(); }, [context]);

  const record = useCallback((index: number, selected = false) => {
    const product = products[index];
    if (!product || document.hidden || !enabled()) return;
    const params = { item_list_id: list, ...commerce([product], index, list) };
    // A direct selection also proves exposure, even before the observer runs.
    if (!seen.current.has(product.id)) {
      seen.current.add(product.id);
      track("view_item_list", params);
    }
    if (selected) track("select_item", params);
  }, [products, list]);

  useEffect(() => {
    const container = root.current;
    if (!container || !("IntersectionObserver" in window)) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (active && entry.intersectionRatio >= 0.5 && container.contains(entry.target)) {
          record(Number((entry.target as HTMLElement).dataset.listIndex));
        }
      }
    }, { threshold: 0.5 });
    function refresh() {
      observer.disconnect();
      if (!document.hidden && enabled()) {
        container?.querySelectorAll("[data-list-index]").forEach(node => observer.observe(node));
      }
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("analytics-enabled", refresh);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("analytics-enabled", refresh);
    };
  }, [record, slide, context]);

  return { root, select: (index: number) => record(index, true) };
}
