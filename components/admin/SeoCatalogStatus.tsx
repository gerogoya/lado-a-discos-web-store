"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

type State = Tables["catalog_seo"]["Row"];

const localReview = process.env.NODE_ENV === "development" &&
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

export function SeoCatalogStatus({ version, saving }: { version: number; saving: boolean }) {
  const [state, setState] = useState<State>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const { data, error } = await createSupabaseBrowserClient().from("catalog_seo").select("*").single();
      if (id !== sequence.current) return;
      if (error || !data) throw error;
      setState(data);
      setChecked(version);
      setError("");
    } catch {
      if (id === sequence.current) setError("No se pudo verificar el estado SEO.");
    }
  }, [version]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      sequence.current++;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const expired = state && Date.now() - Date.parse(state.changed_at) >= 45 * 60_000;
  const sending = !expired && state?.stage === "sending";
  const active = !expired && (state?.stage === "accepted" || state?.stage === "running");
  const pending = !!state && state.revision > (active ? state.target : state.published);
  const failed = state?.stage === "failed" || (expired && state?.stage !== "idle");
  const guard = saving || (!localReview && (pending || busy || sending || (checked !== version && !error)));

  useEffect(() => {
    if (!guard) {
      dialog.current?.close();
      return;
    }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function intercept(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!event.target.closest("[data-admin-signout]") &&
          (!link || link.target === "_blank" || link.origin !== location.origin)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dialog.current?.showModal();
    }
    function addGuard() {
      if (!history.state?.seoGuard) history.pushState({ seoGuard: true }, "", location.href);
    }
    function back() {
      addGuard();
      dialog.current?.showModal();
    }
    addGuard();
    window.addEventListener("beforeunload", warn);
    window.addEventListener("popstate", back);
    document.addEventListener("click", intercept, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", back);
      document.removeEventListener("click", intercept, true);
      if (history.state?.seoGuard) history.back();
    };
  }, [guard]);

  async function requestUpdate() {
    if (localReview || busy || active || sending || saving) return;
    setBusy(true);
    try {
      const result = await createSupabaseBrowserClient().functions.invoke("catalog-seo", { body: {} });
      await refresh();
      if (result.error) setError("No se pudo confirmar la solicitud. Revisá el estado.");
    } catch {
      setError("No se pudo solicitar la actualización.");
    } finally {
      setBusy(false);
    }
  }
  const message = saving ? "Guardando cambios…" : busy || sending ? "Enviando solicitud…"
    : active ? (pending ? "Actualización en curso. Hay cambios posteriores pendientes." : "Actualización en curso. Ya podés salir.")
    : failed ? "No se confirmó la publicación. Podés reintentar."
    : pending ? "Hay cambios pendientes de actualización SEO."
    : state ? "Catálogo SEO actualizado." : "Consultando estado SEO…";
  const action = !localReview && (pending || failed)
    ? <button type="button" className="primary-action" disabled={busy || saving || sending || active} onClick={requestUpdate}>
        {failed ? "🔄 Reintentar actualización SEO" : "🔄 Actualizar catálogo SEO"}
      </button> : null;

  return <>
    <section className="seo-banner" data-pending={pending}>
      <div role="status">
        <strong>{message}</strong>
        {localReview && (pending || failed) && <small>La publicación SEO está deshabilitada en local. Podés salir del panel cuando termines de guardar.</small>}
        {state?.published_at && <small>Última publicación: {new Date(state.published_at).toLocaleString("es-AR")}</small>}
        {error && <p>{error}</p>}
      </div>
      {action}
      {error && <button type="button" className="secondary-action" onClick={refresh}>Consultar estado</button>}
    </section>
    <dialog ref={dialog} className="seo-dialog" aria-labelledby="seo-title" aria-describedby="seo-message">
      <h2 id="seo-title">Antes de salir del panel</h2>
      <p id="seo-message" role="status">{message} {error}</p>
      {active && pending && <p>Cuando termine la publicación podrás solicitar otra para los cambios nuevos.</p>}
      <div className="admin-actions">
        <button type="button" className="secondary-action" onClick={() => dialog.current?.close()}>Volver al panel</button>
        {action}
      </div>
    </dialog>
  </>;
}
