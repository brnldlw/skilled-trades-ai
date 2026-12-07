"use client";

import React, { useState } from "react";
import { useLang } from "./LanguageContext";

const REASONS: { key: string; en: string; es: string }[] = [
  { key: "wrong", en: "Wrong / not helpful", es: "Incorrecta / no sirve" },
  { key: "unsafe", en: "Unsafe advice", es: "Consejo peligroso" },
  { key: "offensive", en: "Offensive", es: "Ofensiva" },
  { key: "other", en: "Other", es: "Otro" },
];

/** Small "Report" link under an AI answer. Saves to ai_reports via /api/ai-report. */
export function ReportAiButton({ content, feature = "ai-chat", dark = false }: { content: string; feature?: string; dark?: boolean }) {
  const { lang } = useLang();
  const es = lang === "es";
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const color = dark ? "rgba(240,246,255,0.7)" : "#64748b";

  async function send(reason: string) {
    setState("sending");
    try {
      const r = await fetch("/api/ai-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, feature, content }),
      });
      setState(r.ok ? "done" : "error");
    } catch {
      setState("error");
    }
    setOpen(false);
  }

  if (state === "done") return <span style={{ fontSize: 11, color }}>{es ? "Gracias, reportado." : "Thanks — reported."}</span>;

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={state === "sending"}
        style={{ background: "none", border: "none", padding: 0, fontSize: 11, color, cursor: "pointer", textDecoration: "underline", fontFamily: "inherit" }}
      >
        ⚑ {state === "error" ? (es ? "Error — reintentar" : "Failed — try again") : es ? "Reportar respuesta" : "Report answer"}
      </button>
      {open && (
        <span style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {REASONS.map(r => (
            <button
              key={r.key}
              type="button"
              onClick={() => send(r.key)}
              style={{ fontSize: 11, padding: "4px 8px", borderRadius: 999, border: "1px solid #cbd5e1", background: "#fff", color: "#1e3a5f", cursor: "pointer", fontFamily: "inherit" }}
            >
              {es ? r.es : r.en}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
