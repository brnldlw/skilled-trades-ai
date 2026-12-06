"use client";

import React from "react";
import { useLang } from "./LanguageContext";

export type TabKey = "job" | "units" | "tools" | "ai" | "more";

export const TAB_ITEMS: { key: TabKey; icon: string; label: { en: string; es: string } }[] = [
  { key: "job", icon: "🔧", label: { en: "Job", es: "Trabajo" } },
  { key: "units", icon: "📋", label: { en: "Units", es: "Equipos" } },
  { key: "tools", icon: "🧮", label: { en: "Tools", es: "Herram." } },
  { key: "ai", icon: "🤖", label: { en: "AI", es: "IA" } },
  { key: "more", icon: "☰", label: { en: "More", es: "Más" } },
];

/**
 * Bottom tab bar. On the field page (/hvac_units) TabShell passes `onSelect`
 * to switch tabs in place; elsewhere (home dashboard) each tab links into
 * /hvac_units?tab=… so navigation looks and works the same everywhere.
 */
export function BottomTabBar({ active, onSelect }: { active: TabKey | null; onSelect?: (tab: TabKey) => void }) {
  const { lang } = useLang();
  const es = lang === "es";
  return (
    <nav
      data-tab-keep=""
      aria-label={es ? "Secciones" : "Sections"}
      style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 880, background: "#0f1f3d", display: "flex", paddingBottom: "env(safe-area-inset-bottom, 0px)", boxShadow: "0 -2px 10px rgba(0,0,0,0.2)" }}
    >
      {TAB_ITEMS.map(tb => {
        const isActive = tb.key === active;
        const style: React.CSSProperties = { flex: 1, background: "none", border: "none", color: isActive ? "#f97316" : "#cbd5e1", padding: "8px 2px 6px", minHeight: 58, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, fontFamily: "inherit", textDecoration: "none" };
        const inner = (
          <>
            <span style={{ fontSize: 20, lineHeight: 1 }}>{tb.icon}</span>
            <span style={{ fontSize: 11, fontWeight: isActive ? 800 : 600 }}>{tb.label[es ? "es" : "en"]}</span>
          </>
        );
        return onSelect ? (
          <button key={tb.key} aria-current={isActive ? "page" : undefined} onClick={() => onSelect(tb.key)} style={style}>{inner}</button>
        ) : (
          <a key={tb.key} href={`/hvac_units?tab=${tb.key}`} style={style}>{inner}</a>
        );
      })}
    </nav>
  );
}
