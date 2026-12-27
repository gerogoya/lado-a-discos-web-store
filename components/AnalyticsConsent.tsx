"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AnalyticsPageViews } from "./AnalyticsPageViews";

export const analyticsConsentKey = "lado-a-discos-analytics-consent";
type Consent = "accepted" | "declined";

export function AnalyticsConsent() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);
  const banner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = banner.current;
    if (!element) return;
    const measure = () => document.documentElement.style.setProperty("--consent-height", `${element.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => { observer.disconnect(); document.documentElement.style.removeProperty("--consent-height"); };
  }, [consent, pathname]);

  useEffect(() => {
    function syncPreference(event: StorageEvent) {
      if (event.key === analyticsConsentKey || event.key === null) {
        setConsent(event.newValue === "accepted" || event.newValue === "declined" ? event.newValue : null);
      }
    }
    window.addEventListener("storage", syncPreference);
    try {
      const saved = window.localStorage.getItem(analyticsConsentKey);
      setConsent(saved === "accepted" || saved === "declined" ? saved : null);
    } catch {
      setConsent(null);
    }
    return () => window.removeEventListener("storage", syncPreference);
  }, []);

  const admin = pathname.startsWith("/admin");

  function choose(value: Consent) {
    try {
      window.localStorage.setItem(analyticsConsentKey, value);
    } catch {
      // The current choice still applies for this visit.
    }
    setConsent(value);
  }

  return (
    <>
      <Suspense fallback={null}><AnalyticsPageViews accepted={consent === "accepted"} /></Suspense>

      {!admin && consent === null && (
        <div ref={banner} className="analytics-consent" role="region" aria-label="Preferencias de privacidad">
          <div className="analytics-consent-inner">
          <p>Usamos Google Analytics para conocer las visitas al sitio. Solo se activa si aceptás. <Link href="/privacidad">Más información</Link>.</p>
          <div className="analytics-consent-actions">
            <button type="button" onClick={() => choose("declined")}>Rechazar</button>
            <button type="button" onClick={() => choose("accepted")}>Aceptar</button>
          </div>
          </div>
        </div>
      )}

      {!admin && <footer className="site-footer site-shell">
        <span>LADO A DISCOS · Sitio desarrollado por Greyline Studio</span>
        <Link className="privacy-link" href="/privacidad">Preferencias de privacidad</Link>
      </footer>}
    </>
  );
}
