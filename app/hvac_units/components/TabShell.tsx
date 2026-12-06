"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLang } from "../../components/LanguageContext";
import { t, type TranslationKey } from "../../lib/translations";
import { LanguageToggle } from "../../components/LanguageContext";

/*
 * Tab layout for the field page.
 *
 * The page keeps rendering every section exactly as before (so nothing typed
 * in is ever lost); this controller only decides what is SHOWN:
 *
 *   - Each section declares where it lives with `data-place` (SectionCard's
 *     `place` prop, or `data-place` on a plain block). Tokens, space-separated:
 *       "job"      every Job step         "job:2"  Job step 2 only
 *       "units"    Units tab              "ai"     AI tab
 *       "tools"    Tools tab (opened from the Tools grid by its id)
 *       "more"     More tab  (opened from the More grid by its id)
 *   - Untagged content belongs to the Job tab (all steps), so nothing can
 *     vanish by accident.
 *   - Hidden parts get `data-tab-hidden` (display:none via globals.css). They
 *     stay mounted, so state is kept across tabs.
 *
 * Other components talk to it with window events:
 *   mhvacr:goto     {id}          open whatever tab/step holds element #id and scroll to it
 *   mhvacr:setstep  {step}        switch the Job step (used by StepProgressBar)
 *   mhvacr:tabstate {tab, step}   broadcast after every change
 */

export type TabKey = "job" | "units" | "tools" | "ai" | "more";

type Launch = { id: string; icon: string; labelKey?: TranslationKey; label?: { en: string; es: string }; words?: string };

const TOOLS: Launch[] = [
  { id: "calculators", icon: "🧮", labelKey: "card_title_hvac_calculators", words: "pt chart superheat subcooling delta t cfm capacitor mfd ohms gas heat rise calculator" },
  { id: "refrigerant-reference", icon: "❄️", labelKey: "nav_refrigerant_ref", words: "r410a r22 r404a r454b r32 a2l gwp oil refrigerant" },
  { id: "error-codes", icon: "🚨", labelKey: "nav_error_code_lookup", words: "fault code error blink lockout" },
  { id: "wiring-reference", icon: "⚡", labelKey: "nav_wiring_ref", words: "wiring circuit 24v contactor control schematic" },
  { id: "belt-reference", icon: "🔄", labelKey: "nav_belt_ref", words: "belt gates dayco browning 4l 5v" },
  { id: "filter-reference", icon: "🌬️", labelKey: "nav_filter_ref", words: "filter merv size" },
  { id: "parts-reference", icon: "🧰", labelKey: "nav_parts_ref", words: "capacitor contactor motor parts cross reference" },
  { id: "parts-lookup", icon: "🔍", labelKey: "nav_parts_lookup", words: "supply house johnstone parts near me" },
  { id: "parts-manuals", icon: "📖", labelKey: "nav_parts_manuals_assist", words: "manual pdf service manual parts list" },
];

const MORE: Launch[] = [
  { id: "pm-forms", icon: "📋", labelKey: "nav_pm_forms", words: "pm form preventive maintenance" },
  { id: "estimator", icon: "💰", labelKey: "nav_estimator", words: "quote estimate replacement" },
  { id: "refrigerant-log", icon: "🧪", labelKey: "nav_refrigerant_log", words: "epa 608 refrigerant log" },
  { id: "learning-hub", icon: "📚", labelKey: "nav_learning", words: "training learning" },
  { id: "company-admin", icon: "👥", label: { en: "Company & team", es: "Empresa y equipo" }, words: "add tech team join code company" },
  { id: "historical-entry", icon: "🕘", label: { en: "Historical entry mode", es: "Modo de entrada histórica" }, words: "old calls history entry" },
  { id: "quick-start", icon: "❓", label: { en: "Help / Quick start", es: "Ayuda / Inicio rápido" }, words: "help faq how to" },
  { id: "admin-tools", icon: "📥", label: { en: "Import work orders (CSV)", es: "Importar órdenes (CSV)" }, words: "import csv work orders bulk" },
  { id: "expert-hotline", icon: "📞", labelKey: "nav_expert", words: "expert hotline" },
];

const TABS: { key: TabKey; icon: string; label: { en: string; es: string } }[] = [
  { key: "job", icon: "🔧", label: { en: "Job", es: "Trabajo" } },
  { key: "units", icon: "📋", label: { en: "Units", es: "Equipos" } },
  { key: "tools", icon: "🧮", label: { en: "Tools", es: "Herram." } },
  { key: "ai", icon: "🤖", label: { en: "AI", es: "IA" } },
  { key: "more", icon: "☰", label: { en: "More", es: "Más" } },
];

const STORE_KEY = "mhvacr_tab_state_v1";

function placeTokens(el: Element): string[] {
  return (el.getAttribute("data-place") || "").split(/\s+/).filter(Boolean);
}

export function TabShell({ rootId }: { rootId: string }) {
  const { lang } = useLang();
  const es = lang === "es";
  const [tab, setTab] = useState<TabKey>("job");
  const [step, setStep] = useState(1);
  const [focus, setFocus] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const pendingScroll = useRef<string | null>(null);
  const restored = useRef(false);

  // Restore last tab/step for this browser session.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null");
      if (s && typeof s === "object") {
        if (TABS.some(x => x.key === s.tab)) setTab(s.tab);
        if (s.step >= 1 && s.step <= 5) setStep(s.step);
        if (typeof s.focus === "string" || s.focus === null) setFocus(s.focus);
      }
    } catch {}
    restored.current = true;
  }, []);

  useEffect(() => {
    if (!restored.current) return;
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ tab, step, focus })); } catch {}
    window.dispatchEvent(new CustomEvent("mhvacr:tabstate", { detail: { tab, step } }));
  }, [tab, step, focus]);

  const isVisible = useCallback((el: Element) => {
    const tokens = placeTokens(el);
    if (tab === "job") return tokens.includes("job") || tokens.includes(`job:${step}`);
    if (tab === "units" || tab === "ai") return tokens.includes(tab);
    // tools / more: only the opened item
    return tokens.includes(tab) && !!focus && el.id === focus;
  }, [tab, step, focus]);

  // Apply visibility to the page.
  const apply = useCallback(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    root.querySelectorAll("[data-tab-hidden]").forEach(e => e.removeAttribute("data-tab-hidden"));

    const tagged = Array.from(root.querySelectorAll("[data-place]"));
    const visible = new Set(tagged.filter(isVisible));
    // A tagged block also shows if something inside it is visible.
    for (const el of tagged) {
      if (visible.has(el)) continue;
      const inner = Array.from(el.querySelectorAll("[data-place]")).some(d => visible.has(d));
      if (!inner) el.setAttribute("data-tab-hidden", "");
    }

    // Outside the Job tab, untagged content is hidden too.
    if (tab !== "job") {
      const keep = (n: Element) => n.hasAttribute("data-tab-keep") || visible.has(n);
      const walk = (node: Element) => {
        for (const c of Array.from(node.children)) {
          if (keep(c)) continue;
          const hasKeep = c.querySelector("[data-tab-keep]") || Array.from(visible).some(v => c.contains(v));
          if (hasKeep) walk(c);
          else c.setAttribute("data-tab-hidden", "");
        }
      };
      walk(root);
    }

    // Collapse wrappers left empty (their margins would leave gaps).
    const all = Array.from(root.querySelectorAll("div, section"));
    for (let i = all.length - 1; i >= 0; i--) {
      const el = all[i];
      if (el.hasAttribute("data-tab-hidden") || el.hasAttribute("data-tab-keep")) continue;
      const kids = Array.from(el.children);
      if (!kids.length) continue;
      if (!kids.every(k => k.hasAttribute("data-tab-hidden"))) continue;
      const hasText = Array.from(el.childNodes).some(n => n.nodeType === 3 && (n.textContent || "").trim());
      if (!hasText) el.setAttribute("data-tab-hidden", "");
    }

    // Which launcher items exist on this page (admin-only / web-only ones vary).
    const p: Record<string, boolean> = {};
    for (const it of [...TOOLS, ...MORE]) p[it.id] = !!document.getElementById(it.id);
    setPresent(prev => (JSON.stringify(prev) === JSON.stringify(p) ? prev : p));

    if (pendingScroll.current) {
      const el = document.getElementById(pendingScroll.current);
      pendingScroll.current = null;
      if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [rootId, tab, isVisible]);

  useLayoutEffect(() => { apply(); }, [apply]);

  // Re-apply when the page re-renders sections.
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    });
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, [rootId, apply]);

  const go = useCallback((next: { tab: TabKey; step?: number; focus?: string | null }, scrollTo?: string) => {
    setTab(next.tab);
    if (next.step) setStep(next.step);
    setFocus(next.focus === undefined ? null : next.focus);
    if (scrollTo) pendingScroll.current = scrollTo;
    else window.scrollTo({ top: 0 });
  }, []);

  // Open whatever holds element #id.
  const gotoId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const holder = el.closest("[data-place]");
    const tokens = holder ? placeTokens(holder) : ["job"];
    const jobStep = tokens.find(x => /^job:\d$/.test(x));
    if (jobStep) return go({ tab: "job", step: Number(jobStep.slice(4)) }, id);
    if (tokens.includes("job")) return go({ tab: "job" }, id);
    for (const k of ["ai", "units"] as const) if (tokens.includes(k)) return go({ tab: k }, id);
    for (const k of ["tools", "more"] as const) {
      if (tokens.includes(k)) return go({ tab: k, focus: (holder as HTMLElement).id || id }, id);
    }
  }, [go]);

  useEffect(() => {
    const onGoto = (e: Event) => { const id = (e as CustomEvent).detail?.id; if (id) gotoId(id); };
    const onStep = (e: Event) => { const s = Number((e as CustomEvent).detail?.step); if (s >= 1 && s <= 5) go({ tab: "job", step: s }); };
    window.addEventListener("mhvacr:goto", onGoto);
    window.addEventListener("mhvacr:setstep", onStep);
    // Deep link on load, e.g. /hvac_units#calculators from the menu on another page.
    const hash = window.location.hash.replace("#", "");
    if (hash) setTimeout(() => gotoId(hash), 300);
    return () => {
      window.removeEventListener("mhvacr:goto", onGoto);
      window.removeEventListener("mhvacr:setstep", onStep);
    };
  }, [gotoId, go]);

  // Strip a leading emoji some titles carry; the tile shows its own icon.
  const label = (it: Launch) =>
    (it.labelKey ? t(it.labelKey, lang) : it.label ? it.label[es ? "es" : "en"] : it.id).replace(/^[^\p{L}\p{N}]+/u, "");
  const items = tab === "tools" ? TOOLS : tab === "more" ? MORE : [];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(it => present[it.id] && (!q || `${label(it)} ${it.words || ""}`.toLowerCase().includes(q)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, present, query, lang]);

  const focusedItem = items.find(it => it.id === focus);

  return (
    <>
      {/* Launcher grid / back bar for Tools and More */}
      <div data-tab-keep="" style={{ display: tab === "tools" || tab === "more" ? "block" : "none" }}>
        {focus && focusedItem ? (
          <button
            onClick={() => { setFocus(null); window.scrollTo({ top: 0 }); }}
            style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", color: "#2563eb", fontWeight: 800, fontSize: 15, padding: "6px 0", marginBottom: 6, fontFamily: "inherit" }}
          >
            ← {tab === "tools" ? (es ? "Todas las herramientas" : "All tools") : (es ? "Más" : "More")}
          </button>
        ) : (
          <div style={{ marginBottom: 12 }}>
            <h2 style={{ fontSize: 20, fontWeight: 900, color: "#0f1f3d", margin: "4px 0 10px" }}>
              {tab === "tools" ? (es ? "Herramientas" : "Tools") : (es ? "Más" : "More")}
            </h2>
            {tab === "more" && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12, padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 12, background: "#fff" }}>
                <span style={{ fontWeight: 800, color: "#0f1f3d", fontSize: 14 }}>{es ? "Idioma" : "Language"}</span>
                <LanguageToggle />
              </div>
            )}
            {tab === "tools" && (
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={es ? "Buscar: PT, superheat, correa, código…" : "Search: PT chart, superheat, belt, code…"}
                style={{ width: "100%", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: 10, marginBottom: 12, background: "#fff" }}
              />
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
              {shown.map(it => (
                <button
                  key={it.id}
                  onClick={() => { setFocus(it.id); window.scrollTo({ top: 0 }); }}
                  style={{ textAlign: "left", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "14px 12px", display: "flex", flexDirection: "column", gap: 6, minHeight: 88, fontFamily: "inherit", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}
                >
                  <span style={{ fontSize: 24 }}>{it.icon}</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "#0f1f3d", lineHeight: 1.25 }}>{label(it)}</span>
                </button>
              ))}
              {shown.length === 0 && (
                <div style={{ gridColumn: "1 / -1", color: "#64748b", fontSize: 14, padding: 8 }}>
                  {es ? "Nada coincide." : "Nothing matches."}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom tab bar */}
      <nav
        data-tab-keep=""
        aria-label={es ? "Secciones" : "Sections"}
        style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 880, background: "#0f1f3d", display: "flex", paddingBottom: "env(safe-area-inset-bottom, 0px)", boxShadow: "0 -2px 10px rgba(0,0,0,0.2)" }}
      >
        {TABS.map(tb => {
          const active = tb.key === tab;
          return (
            <button
              key={tb.key}
              aria-current={active ? "page" : undefined}
              onClick={() => (tb.key === tab && (tb.key === "tools" || tb.key === "more") ? setFocus(null) : go({ tab: tb.key, focus: null }))}
              style={{ flex: 1, background: "none", border: "none", color: active ? "#f97316" : "#cbd5e1", padding: "8px 2px 6px", minHeight: 58, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, fontFamily: "inherit" }}
            >
              <span style={{ fontSize: 20, lineHeight: 1 }}>{tb.icon}</span>
              <span style={{ fontSize: 11, fontWeight: active ? 800 : 600 }}>{tb.label[es ? "es" : "en"]}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
