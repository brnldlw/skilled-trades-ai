"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "../lib/supabase/client";
import { useLang } from "./LanguageContext";

// AI data-sharing consent (App Store Guideline 5.1.2(i)).
//
// - Shown once after sign-in until the user answers.
// - Opens again whenever an AI request is refused for lack of consent, and
//   from the side menu ("AI data sharing").
// - The answer is stored on the account (profiles.ai_consent_at) by
//   /api/account/ai-consent; the AI routes enforce it on the server.

export const OPEN_AI_CONSENT_EVENT = "mhvacr:open-ai-consent";
const DISMISSED_KEY = "mhvacr_ai_consent_dismissed";
const PUBLIC_PATHS = ["/", "/auth", "/privacy", "/terms", "/checkout", "/delete-account"];

const copy = {
  en: {
    title: "Allow AI data sharing?",
    intro: "My HVACR Tool uses outside AI services to power its diagnostic features. Before anything is sent, we need your OK.",
    whatTitle: "What is sent",
    what: [
      "What you type into AI features: symptoms, readings, questions and notes",
      "Photos and videos you choose to analyze (nameplates, gauges, components)",
      "The unit details on the job (equipment type, make, model, refrigerant)",
    ],
    whoTitle: "Who receives it",
    who: "Anthropic (Claude) and OpenAI. They process it only to return the answer you see, and under their API terms they don't use it to train their models.",
    notSent: "Not sent: your password, payment details, or anything you don't submit to an AI feature.",
    off: "If you choose Not now, the AI features stay off. Calculators, references, unit history and everything else still work. You can change this any time in the menu under AI data sharing.",
    agree: "I agree",
    notNow: "Not now",
    turnOff: "Turn off AI data sharing",
    onNow: "AI data sharing is on.",
    policy: "Privacy Policy",
    saving: "Saving…",
  },
  es: {
    title: "¿Permitir compartir datos con IA?",
    intro: "My HVACR Tool usa servicios de IA externos para sus funciones de diagnóstico. Antes de enviar algo, necesitamos tu permiso.",
    whatTitle: "Qué se envía",
    what: [
      "Lo que escribes en las funciones de IA: síntomas, lecturas, preguntas y notas",
      "Fotos y videos que eliges analizar (placas, manómetros, componentes)",
      "Los datos del equipo del trabajo (tipo, marca, modelo, refrigerante)",
    ],
    whoTitle: "Quién lo recibe",
    who: "Anthropic (Claude) y OpenAI. Lo procesan solo para darte la respuesta y, según sus términos de API, no lo usan para entrenar sus modelos.",
    notSent: "No se envía: tu contraseña, datos de pago ni nada que no envíes a una función de IA.",
    off: "Si eliges Ahora no, las funciones de IA quedan apagadas. Las calculadoras, referencias, historial de equipos y todo lo demás siguen funcionando. Puedes cambiarlo en el menú, en Datos con IA.",
    agree: "Acepto",
    notNow: "Ahora no",
    turnOff: "Desactivar datos con IA",
    onNow: "Compartir datos con IA está activado.",
    policy: "Política de Privacidad",
    saving: "Guardando…",
  },
};

export function AiConsentGate() {
  const { lang } = useLang();
  const c = copy[lang === "es" ? "es" : "en"];
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [consented, setConsented] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isPublic = PUBLIC_PATHS.includes(pathname);

  // Check on load (signed-in pages only).
  useEffect(() => {
    if (isPublic) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase.from("profiles").select("ai_consent_at").eq("id", user.id).maybeSingle();
      if (cancelled) return;
      const has = !!data?.ai_consent_at;
      setConsented(has);
      let dismissed = false;
      try { dismissed = sessionStorage.getItem(DISMISSED_KEY) === "1"; } catch {}
      if (!has && !dismissed) setOpen(true);
    })();
    return () => { cancelled = true; };
  }, [isPublic]);

  // Re-open from the menu, or when the server refuses an AI request.
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener(OPEN_AI_CONSENT_EVENT, openIt);

    const originalFetch = window.fetch;
    const wrapped: typeof window.fetch = async (...args) => {
      const res = await originalFetch(...args);
      if (res.status === 403) {
        try {
          const body = await res.clone().json();
          if (body?.code === "ai_consent_required") setOpen(true);
        } catch {}
      }
      return res;
    };
    window.fetch = wrapped;
    return () => {
      window.removeEventListener(OPEN_AI_CONSENT_EVENT, openIt);
      if (window.fetch === wrapped) window.fetch = originalFetch;
    };
  }, []);

  const save = useCallback(async (agree: boolean) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/ai-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agree }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "Save failed");
      setConsented(agree);
      setOpen(false);
    } catch (e: any) {
      setError(e?.message || "Save failed");
    } finally {
      setBusy(false);
    }
  }, []);

  const notNow = useCallback(() => {
    try { sessionStorage.setItem(DISMISSED_KEY, "1"); } catch {}
    setOpen(false);
  }, []);

  if (!open || isPublic) return null;

  const btn: React.CSSProperties = { flex: 1, padding: "13px 0", borderRadius: 10, fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: "inherit", border: "none" };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ai-consent-title"
      style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(15,31,61,0.72)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 12 }}>
      <div style={{ background: "#fff", borderRadius: 16, maxWidth: 480, width: "100%", maxHeight: "90vh", overflowY: "auto", padding: "22px 20px calc(20px + env(safe-area-inset-bottom))", boxShadow: "0 10px 40px rgba(0,0,0,0.35)" }}>
        <div style={{ fontSize: 28, marginBottom: 6 }}>🤖</div>
        <h2 id="ai-consent-title" style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 800, color: "#0f1f3d" }}>{c.title}</h2>
        <p style={{ margin: "0 0 14px", fontSize: 14, color: "#334155", lineHeight: 1.5 }}>{c.intro}</p>

        <div style={{ fontSize: 13, fontWeight: 800, color: "#0f1f3d", marginBottom: 4 }}>{c.whatTitle}</div>
        <ul style={{ margin: "0 0 12px", paddingLeft: 18, fontSize: 13, color: "#334155", lineHeight: 1.5 }}>
          {c.what.map(w => <li key={w}>{w}</li>)}
        </ul>

        <div style={{ fontSize: 13, fontWeight: 800, color: "#0f1f3d", marginBottom: 4 }}>{c.whoTitle}</div>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: "#334155", lineHeight: 1.5 }}>{c.who}</p>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: "#334155", lineHeight: 1.5 }}>{c.notSent}</p>
        <p style={{ margin: "0 0 14px", fontSize: 12, color: "#64748b", lineHeight: 1.5 }}>{c.off}</p>

        <a href="/privacy" style={{ fontSize: 12, color: "#2563eb", fontWeight: 700 }}>{c.policy}</a>

        {error && <div style={{ marginTop: 10, color: "#dc2626", fontSize: 12 }}>{error}</div>}

        {consented ? (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13, color: "#16a34a", fontWeight: 700, marginBottom: 10 }}>✓ {c.onNow}</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => save(false)} disabled={busy} style={{ ...btn, background: "#f1f5f9", color: "#b91c1c" }}>{busy ? c.saving : c.turnOff}</button>
              <button onClick={() => setOpen(false)} disabled={busy} style={{ ...btn, background: "#0f1f3d", color: "#fff" }}>OK</button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button onClick={notNow} disabled={busy} style={{ ...btn, background: "#f1f5f9", color: "#0f1f3d" }}>{c.notNow}</button>
            <button onClick={() => save(true)} disabled={busy} style={{ ...btn, background: "#f97316", color: "#fff" }}>{busy ? c.saving : c.agree}</button>
          </div>
        )}
      </div>
    </div>
  );
}
