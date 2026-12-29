"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadingProductTitle, privacyTitle, storeTitle } from "@/lib/page-titles";

import { disableKey, exclusionKey, measurementId, track, type AnalyticsWindow } from "@/lib/analytics";

export function AnalyticsPageViews({ accepted }: { accepted: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [tagSource, setTagSource] = useState("");
  const [notice, setNotice] = useState("");
  const excluded = useRef(false);
  const [preferenceRevision, setPreferenceRevision] = useState(0);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === exclusionKey) setPreferenceRevision(value => value + 1);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const [tagReady, setTagReady] = useState(false);
  const visit = useRef<{ url: string; sent: boolean; referrer: string } | null>(null);
  const initialized = useRef(false);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const relativePath = basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))
    ? pathname.slice(basePath.length) : pathname;
  const path = relativePath.replace(/\/$/, "") || "/";
  const admin = path === "/admin" || path.startsWith("/admin/");

  useEffect(() => {
    const analytics = window as AnalyticsWindow;
    const url = new URL(window.location.href);
    const control = url.searchParams.get("tracking");
    const changing = control === "off" || control === "on";
    if (changing) excluded.current = control === "off";
    try {
      if (changing) {
        if (excluded.current) localStorage.setItem(exclusionKey, "1");
        else localStorage.removeItem(exclusionKey);
        setNotice(excluded.current ? "Medición desactivada en este navegador." : "Exclusión eliminada. Se respeta tu elección de privacidad.");
      } else excluded.current = localStorage.getItem(exclusionKey) === "1";
    } catch {
      if (changing) setNotice("Cambio aplicado solo para esta visita.");
    }
    if (changing) {
      url.searchParams.delete("tracking");
      window.history.replaceState(null, "", url);
      visit.current = null;
    }
    const permit = accepted && !admin && !excluded.current;
    analytics[disableKey] = !permit;
    // Local sessions only use an intercepted test script. Never load production GA4 there.
    const local = process.env.NODE_ENV !== "production" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    setTagSource(permit ? (local ? "/analytics-preview.js" : `https://www.googletagmanager.com/gtag/js?id=${measurementId}`) : "");
    const actual = url.pathname + url.search;
    for (const key of Array.from(url.searchParams.keys())) {
      if (!/^(slug|utm_source|utm_medium|utm_campaign)$/.test(key)
          || !/^[\p{L}\d_-]+$/u.test(url.searchParams.get(key) || "")) url.searchParams.delete(key);
    }
    url.hash = "";
    const location = url.href;
    if (visit.current?.url !== location) {
      visit.current = { url: location, sent: false, referrer: visit.current?.url || document.referrer.split(/[?#]/)[0] };
    }
    if (admin) return;

    if (permit && !initialized.current) {
      analytics.dataLayer = analytics.dataLayer || [];
      analytics.gtag = function () { analytics.dataLayer!.push(arguments); };
      analytics.gtag("js", new Date());
      // Release prerequisite: also disable Enhanced Measurement history pageviews.
      analytics.gtag("config", measurementId, { send_page_view: false, page_location: location, page_referrer: visit.current.referrer });
      initialized.current = true;
    }

    if (permit) window.dispatchEvent(new Event("analytics-enabled"));
    if (permit) analytics.gtag?.("set", { page_location: location, page_referrer: visit.current.referrer });
    const productRoute = path === "/producto" || path.startsWith("/producto/");
    const slug = path === "/producto" ? url.searchParams.get("slug")?.trim() || "" : decodeURIComponent(path.slice("/producto/".length));
    const update = () => {
      // A late response or observer from the previous navigation cannot send a view.
      if (window.location.pathname + window.location.search !== actual) return;
      let title: string;
      let item: string | undefined;
      if (productRoute) {
        const marker = document.querySelector<HTMLElement>("[data-product-slug]");
        if (!marker || marker.dataset.productSlug !== slug) {
          if (document.title !== loadingProductTitle) document.title = loadingProductTitle;
          return;
        }
        title = marker.dataset.pageTitle || loadingProductTitle;
        if (document.title !== title) document.title = title;
        item = marker.dataset.commerce;
        if (marker.dataset.pageReady !== "true") return;
      } else {
        // Only known public screens are measured; unknown/404 routes stay unclassified.
        if (path !== "/" && path !== "/privacidad") return;
        title = path === "/privacidad" ? privacyTitle : storeTitle;
        if (document.title !== title) document.title = title;
      }
      const current = visit.current;
      if (!permit || !tagReady || !current || current.url !== location || current.sent) return;
      current.sent = true;
      track("page_view", {
        page_title: title, page_location: location, page_referrer: current.referrer
      });
      if (item) track("view_item", JSON.parse(item));
    };
    // The marker is committed with the visible product, not with a separate fetch.
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-product-slug", "data-page-title", "data-page-ready"] });
    update();
    return () => observer.disconnect();
  }, [accepted, admin, path, search, tagReady, preferenceRevision]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return <>
    <div role="status" style={{ position: "fixed", top: 8, left: 8, zIndex: 9999, background: "black", color: "white" }}>
      {notice}
    </div>
    {tagSource && accepted && !admin &&
      <Script src={tagSource} strategy="afterInteractive" onReady={() => setTagReady(true)} />}
  </>;
}
