"use client";

import { useEffect, useState } from "react";
import { exclusionKey } from "@/lib/analytics";

export function BrowserExclusion() {
  const [status, setStatus] = useState<"loading" | "excluded" | "included" | "error">("loading");
  useEffect(() => {
    function read() {
      try {
        setStatus(localStorage.getItem(exclusionKey) === "1" ? "excluded" : "included");
      } catch { setStatus("error"); }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  function exclude() {
    try {
      localStorage.setItem(exclusionKey, "1");
      setStatus("excluded");
    } catch { setStatus("error"); }
  }

  return <div className="browser-exclusion" data-status={status}>
    <span role="status">GA4 · {status === "loading" ? "Verificando…" : status === "error" ? "Preferencia no disponible"
      : status === "excluded" ? "Navegador excluido" : "Navegador sin excluir"}</span>
    <small>Solo para la tienda pública en este navegador y dispositivo.</small>
    {status === "included" && <button type="button" className="chip" onClick={exclude}>Excluir este navegador</button>}
  </div>;
}
