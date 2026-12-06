"use client";

import React, { useEffect, useState } from "react";
import { useLang } from "../../components/LanguageContext";
import { t, type TranslationKey } from "../../lib/translations";

const STEPS: { num: number; labelKey: TranslationKey; anchor: string }[] = [
  { num: 1, labelKey: "step_identify", anchor: "new-job" },
  { num: 2, labelKey: "step_complaint", anchor: "measurements" },
  { num: 3, labelKey: "step_diagnose", anchor: "ai-chat" },
  { num: 4, labelKey: "step_repair", anchor: "repair" },
  { num: 5, labelKey: "step_closeout", anchor: "customer-report" },
];

export function StepProgressBar() {
  const { lang } = useLang();
  const [activeStep, setActiveStep] = useState(1);
  const [onJobTab, setOnJobTab] = useState(true);

  // The Job tab shows one step at a time (see TabShell); follow its state.
  useEffect(() => {
    const onState = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      setOnJobTab(d.tab === "job");
      if (d.step) setActiveStep(d.step);
    };
    window.addEventListener("mhvacr:tabstate", onState);
    return () => window.removeEventListener("mhvacr:tabstate", onState);
  }, []);

  function goToStep(step: number) {
    window.dispatchEvent(new CustomEvent("mhvacr:setstep", { detail: { step } }));
  }

  if (!onJobTab) return null;

  return (
    <div style={{
      position: "fixed",
      top: 52, // below nav bar
      left: 0,
      right: 0,
      height: 44,
      background: "#fff",
      borderBottom: "1px solid #e2e8f0",
      display: "flex",
      alignItems: "stretch",
      zIndex: 850,
      boxShadow: "0 2px 4px rgba(0,0,0,0.04)",
    }}>
      {STEPS.map((step, idx) => {
        const isActive = step.num === activeStep;
        const isDone = step.num < activeStep;
        return (
          <button
            key={step.num}
            onClick={() => goToStep(step.num)}
            style={{
              flex: 1,
              border: "none",
              background: isActive ? "#0f1f3d" : isDone ? "#f0fdf4" : "#fff",
              color: isActive ? "#fff" : isDone ? "#16a34a" : "#94a3b8",
              cursor: "pointer",
              fontFamily: "inherit",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              padding: "2px 4px",
              position: "relative",
              transition: "background 0.2s",
              borderRight: idx < STEPS.length - 1 ? "1px solid #e2e8f0" : "none",
            }}
          >
            {/* Step number */}
            <div style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: isActive ? "rgba(255,255,255,0.2)" : isDone ? "#16a34a" : "#e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 10,
              fontWeight: 800,
              color: isActive ? "#fff" : isDone ? "#fff" : "#94a3b8",
            }}>
              {isDone ? "✓" : step.num}
            </div>
            {/* Label */}
            <div style={{
              fontSize: 9,
              fontWeight: isActive ? 800 : 600,
              letterSpacing: "0.03em",
              textTransform: "uppercase",
              lineHeight: 1,
            }}>
              {t(step.labelKey, lang)}
            </div>
            {/* Active indicator */}
            {isActive && (
              <div style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                height: 2,
                background: "#2563eb",
              }} />
            )}
          </button>
        );
      })}
    </div>
  );
}