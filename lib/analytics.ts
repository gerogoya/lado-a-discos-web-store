import type { Product } from "@/types/product";

export const exclusionKey = "lado-a-discos-tracking-off";
export const measurementId = "G-NWYWRTJ1DJ";
export const disableKey = `ga-disable-${measurementId}` as const;
export type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  [disableKey]?: boolean;
};

export function enabled() {
  const analytics = window as AnalyticsWindow;
  return analytics[disableKey] === false && !!analytics.gtag;
}

export function track(name: string, params: Record<string, unknown>) {
  if (!enabled()) return;
  try {
    (window as AnalyticsWindow).gtag?.("event", name, params);
  } catch {
    // A blocked tag must never interrupt checkout or navigation.
  }
}

type Line = Product & { quantity?: number };
export function commerce(products: Line[], index?: number, list = "catalog") {
  const ars = products.every(p => p.currency === "ARS");
  const items = products.map(p => ({
    item_id: p.id, item_name: p.title || p.album, item_brand: p.artist,
    item_category: p.genre, quantity: p.quantity ?? 1,
    ...(ars && { price: p.price }),
    ...(index !== undefined && { index, item_list_id: list })
  }));
  return {
    items,
    ...(ars && { currency: "ARS", value: products.reduce((sum, p) => sum + p.price * (p.quantity ?? 1), 0) })
  };
}

export function safeTerm(term: string) {
  return /^[\p{L}\p{M}\d '&-]{1,80}$/u.test(term)
    && term.replace(/\D/g, "").length < 6
    && !/\b(?:dni|tel|celular|email|arroba|domicilio|whatsapp|mail|cuit|cbu|password)\b/i.test(term);
}
