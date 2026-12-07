"use client";

import React, { useState, useRef, useEffect } from "react";
import { useLang } from "../../components/LanguageContext";
import { t } from "../../lib/translations";
import { ReportAiButton } from "../../components/ReportAiButton";

// ─── Types ────────────────────────────────────────────────────
type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type ServiceEvent = {
  service_date?: string | null;
  symptom?: string | null;
  final_confirmed_cause?: string | null;
  actual_fix_performed?: string | null;
  parts_replaced?: string | null;
  outcome_status?: string | null;
  callback_occurred?: string | null;
};

type AiChatBotProps = {
  equipmentType?: string;
  manufacturer?: string;
  model?: string;
  refrigerantType?: string;
  symptom?: string;
  propertyType?: string;
  observations?: { label: string; value: string; unit: string; note?: string }[];
  serviceHistory?: ServiceEvent[];
};

// ─── helpers ─────────────────────────────────────────────────
function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ─── Markdown-lite renderer ───────────────────────────────────
// Handles **bold**, *italic*, bullet lists, numbered lists, code.
function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let inList = false;
  let listItems: React.ReactNode[] = [];
  let listOrdered = false;

  function flushList() {
    if (listItems.length) {
      const Tag = listOrdered ? "ol" : "ul";
      elements.push(
        <Tag key={`list-${elements.length}`}
          style={{ paddingLeft: 18, margin: "6px 0", display: "flex", flexDirection: "column", gap: 2 }}>
          {listItems}
        </Tag>
      );
      listItems = [];
      inList = false;
    }
  }

  function renderInline(s: string): React.ReactNode {
    // code
    const parts = s.split(/(`[^`]+`)/g);
    return parts.map((p, i) => {
      if (p.startsWith("`") && p.endsWith("`")) {
        return <code key={i} style={{ background: "#f1f5f9", borderRadius: 4, padding: "1px 5px", fontSize: 12, fontFamily: "monospace" }}>{p.slice(1, -1)}</code>;
      }
      // bold
      const boldParts = p.split(/(\*\*[^*]+\*\*)/g);
      return boldParts.map((bp, j) => {
        if (bp.startsWith("**") && bp.endsWith("**")) {
          return <strong key={`${i}-${j}`}>{bp.slice(2, -2)}</strong>;
        }
        // italic
        const italParts = bp.split(/(\*[^*]+\*)/g);
        return italParts.map((ip, k) => {
          if (ip.startsWith("*") && ip.endsWith("*")) {
            return <em key={`${i}-${j}-${k}`}>{ip.slice(1, -1)}</em>;
          }
          return ip;
        });
      });
    });
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      flushList();
      elements.push(<div key={`br-${i}`} style={{ height: 6 }} />);
      continue;
    }

    // Bullet list
    const bulletMatch = line.match(/^(\s*)[•\-\*]\s+(.+)/);
    if (bulletMatch) {
      if (!inList || listOrdered) { flushList(); inList = true; listOrdered = false; }
      listItems.push(<li key={i} style={{ fontSize: 13, lineHeight: 1.55 }}>{renderInline(bulletMatch[2])}</li>);
      continue;
    }

    // Numbered list
    const numMatch = line.match(/^(\s*)\d+\.\s+(.+)/);
    if (numMatch) {
      if (!inList || !listOrdered) { flushList(); inList = true; listOrdered = true; }
      listItems.push(<li key={i} style={{ fontSize: 13, lineHeight: 1.55 }}>{renderInline(numMatch[2])}</li>);
      continue;
    }

    // Heading (##)
    const h2Match = line.match(/^##\s+(.+)/);
    if (h2Match) {
      flushList();
      elements.push(<div key={i} style={{ fontWeight: 800, fontSize: 14, marginTop: 10, marginBottom: 2, color: "#1a1a2e" }}>{renderInline(h2Match[1])}</div>);
      continue;
    }

    // Normal line
    flushList();
    elements.push(
      <div key={i} style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 1 }}>
        {renderInline(line)}
      </div>
    );
  }
  flushList();
  return <>{elements}</>;
}

// ─── Message Bubble ───────────────────────────────────────────
function Bubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";

  return (
    <div style={{
      display: "flex",
      flexDirection: isUser ? "row-reverse" : "row",
      alignItems: "flex-start",
      gap: 8,
      marginBottom: 12,
    }}>
      {/* Avatar */}
      <div style={{
        width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 14, fontWeight: 900,
        background: isUser ? "#e0f2fe" : "#1e3a5f",
        color: isUser ? "#0369a1" : "#fff",
      }}>
        {isUser ? "T" : "AI"}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: "82%",
        background: isUser ? "#dbeafe" : "#1e3a5f",
        color: isUser ? "#1e3a5f" : "#f0f6ff",
        borderRadius: isUser ? "14px 4px 14px 14px" : "4px 14px 14px 14px",
        padding: "10px 13px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
      }}>
        {isUser
          ? <div style={{ fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{msg.content}</div>
          : <div style={{ color: "#f0f6ff" }}>{renderMarkdown(msg.content)}</div>
        }
        <div style={{
          fontSize: 10, marginTop: 6, opacity: 0.55, textAlign: "right",
          fontFamily: "monospace", letterSpacing: "0.5px",
        }}>
          {formatTime(msg.timestamp)}
        </div>
        {!isUser && (
          <div style={{ marginTop: 4 }}>
            <ReportAiButton content={msg.content} dark />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Typing Indicator ─────────────────────────────────────────
function TypingIndicator() {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 12 }}>
      <div style={{
        width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 900, background: "#1e3a5f", color: "#fff",
      }}>AI</div>
      <div style={{
        background: "#1e3a5f", borderRadius: "4px 14px 14px 14px",
        padding: "12px 16px", display: "flex", gap: 4, alignItems: "center",
      }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{
            width: 6, height: 6, borderRadius: "50%", background: "#93c5fd",
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.6; }
          30% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ─── Quick Starters ───────────────────────────────────────────
const QUICK_START_KEYS = [
  "ai_quick_start_1",
  "ai_quick_start_2",
  "ai_quick_start_3",
  "ai_quick_start_4",
  "ai_quick_start_5",
  "ai_quick_start_6",
] as const;

// ═══════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════
export function AiChatBot({
  equipmentType, manufacturer, model,
  refrigerantType, symptom, propertyType, observations,
  serviceHistory,
}: AiChatBotProps) {
  const { lang } = useLang();
  const es = lang === "es";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showQuickStarts, setShowQuickStarts] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function startVoice() {
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US";
    r.interimResults = false;
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    r.onresult = (e: any) => {
      const text = e.results[e.resultIndex][0].transcript.trim();
      if (text) setInput((prev: string) => prev ? prev + " " + text : text);
    };
    r.start();
  }


  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, [input]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError("");
    setShowQuickStarts(false);

    const userMsg: ChatMessage = {
      id: makeId(),
      role: "user",
      content: trimmed,
      timestamp: new Date(),
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          equipmentType,
          manufacturer,
          model,
          refrigerantType,
          symptom,
          propertyType,
          observations,
          serviceHistory,
          copilotMode: true,
          lang,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || `${t("ai_server_error", lang)} (${res.status})`);
        return;
      }

      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: "assistant",
        content: data.reply || t("ai_no_response", lang),
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(t("ai_network_error", lang) + " " + (err?.message || t("ai_could_not_reach_server", lang)));
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  function clearChat() {
    setMessages([]);
    setError("");
    setShowQuickStarts(true);
  }

  // Build context summary for display
  const contextParts = [
    equipmentType && `${equipmentType}`,
    manufacturer && model && `${manufacturer} ${model}`,
    refrigerantType && refrigerantType !== "Unknown" && refrigerantType,
    symptom && `"${symptom}"`,
  ].filter(Boolean);

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      height: 540,
      background: "#f8fbff",
      border: "1px solid #dde4f0",
      borderRadius: 12,
      overflow: "hidden",
      fontFamily: "inherit",
    }}>

      {/* Header */}
      <div style={{
        background: "#1e3a5f",
        padding: "12px 16px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexShrink: 0,
      }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 14, color: "#fff", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 16 }}>🤖</span> {es ? "Copiloto de Diagnóstico IA" : "AI Diagnostic Copilot"}
          </div>
          {contextParts.length > 0 && (
            <div style={{ fontSize: 11, color: "#93c5fd", marginTop: 2 }}>
              {t("ai_context_label", lang)} {contextParts.join(" · ")}
            </div>
          )}
          {contextParts.length === 0 && (
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
              {t("ai_hint", lang)}
            </div>
          )}
        </div>
        {messages.length > 0 && (
          <button
            onClick={clearChat}
            style={{
              fontSize: 11, padding: "4px 10px", borderRadius: 6, cursor: "pointer",
              background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)",
              color: "#cbd5e1", fontWeight: 700,
            }}
          >
            {t("btn_clear", lang)}
          </button>
        )}
      </div>

      {/* GIGO Warning Banner */}
      <div style={{
        background: "#fffbeb",
        borderBottom: "1px solid #fde68a",
        padding: "6px 14px",
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 13, flexShrink: 0 }}>⚠️</span>
        <span style={{ fontSize: 11, color: "#92400e", lineHeight: 1.4 }}>
          {t("ai_gigo_banner", lang)}
        </span>
      </div>

      {/* Messages area */}
      <div ref={scrollRef} style={{
        flex: 1,
        overflowY: "auto",
        padding: "14px 14px 4px",
        display: "flex",
        flexDirection: "column",
      }}>

        {/* Empty state */}
        {messages.length === 0 && (
          <div style={{ textAlign: "center", padding: "16px 8px" }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>🔧</div>
            <div style={{ fontWeight: 800, fontSize: 14, color: "#1e3a5f", marginBottom: 4 }}>
              {t("ai_chat_empty_title", lang)}
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 16 }}>
              {t("ai_chat_empty_subtitle", lang)}
            </div>
          </div>
        )}

        {/* Quick starts */}
        {showQuickStarts && messages.length === 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {t("ai_quick_questions", lang)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {QUICK_START_KEYS.map((key, i) => {
                const q = t(key, lang);
                return (
                <button key={i} onClick={() => sendMessage(q)} style={{
                  textAlign: "left", padding: "8px 12px", borderRadius: 8,
                  background: "#fff", border: "1px solid #e2e8f0",
                  fontSize: 12, color: "#334155", cursor: "pointer",
                  fontFamily: "inherit", lineHeight: 1.4,
                  transition: "background 0.15s",
                }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9ff")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                >
                  {q}
                </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg) => <Bubble key={msg.id} msg={msg} />)}

        {/* Loading */}
        {loading && <TypingIndicator />}

        {/* Error */}
        {error && (
          <div style={{
            background: "#fef2f2", border: "1px solid #fecaca",
            borderRadius: 8, padding: "10px 12px", fontSize: 12,
            color: "#dc2626", marginBottom: 8,
          }}>
            ⚠️ {error}
            {error.includes("ANTHROPIC_API_KEY") && (
              <div style={{ marginTop: 6, color: "#7f1d1d" }}>
                Add <code style={{ background: "#fee2e2", padding: "1px 4px", borderRadius: 3 }}>ANTHROPIC_API_KEY</code> to your Vercel environment variables and redeploy.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Context badges */}
      {(Array.isArray(observations) && observations.length > 0) || (Array.isArray(serviceHistory) && serviceHistory.length > 0) ? (
        <div style={{
          padding: "5px 14px",
          background: "#eff6ff",
          borderTop: "1px solid #dbeafe",
          fontSize: 11,
          color: "#3b82f6",
          flexShrink: 0,
          display: "flex",
          gap: 10,
          flexWrap: "wrap" as const,
        }}>
          {Array.isArray(observations) && observations.length > 0 && (
            <span>📊 {observations.length} {t(observations.length !== 1 ? "word_field_readings" : "word_field_reading", lang)} {t("in_context_suffix", lang)}</span>
          )}
          {Array.isArray(serviceHistory) && serviceHistory.length > 0 && (
            <span>📋 {serviceHistory.length} {t(serviceHistory.length !== 1 ? "word_prior_service_visits" : "word_prior_service_visit", lang)} {t("in_context_suffix", lang)}</span>
          )}
        </div>
      ) : null}

      {/* Input area */}
      <div style={{
        padding: "10px 12px",
        background: "#fff",
        borderTop: "1px solid #e2e8f0",
        display: "flex",
        gap: 8,
        alignItems: "flex-end",
        flexShrink: 0,
      }}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={es ? "Describe el síntoma o haz una pregunta… (Enter para enviar)" : "Describe symptoms or ask a question… (Enter to send, Shift+Enter for new line)"}
          rows={1}
          disabled={loading}
          style={{
            flex: 1,
            resize: "none" as const,
            border: "1px solid #cbd5e1",
            borderRadius: 10,
            padding: "8px 12px",
            fontSize: 13,
            fontFamily: "inherit",
            lineHeight: 1.5,
            outline: "none",
            background: loading ? "#f8fafc" : "#fff",
            overflowY: "hidden" as const,
            minHeight: 38,
          }}
        />
        {/* Mic button */}
        {typeof window !== "undefined" && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && (
          <button
            type="button"
            onClick={startVoice}
            disabled={loading || listening}
            title={t("ai_speak_question", lang)}
            style={{
              width: 38, height: 38,
              borderRadius: 10,
              border: listening ? "2px solid #dc2626" : "1px solid #e2e8f0",
              background: listening ? "#fef2f2" : "#f8fafc",
              color: listening ? "#dc2626" : "#64748b",
              cursor: loading ? "not-allowed" : "pointer",
              flexShrink: 0,
              fontSize: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: listening ? "mic-pulse 1s ease-in-out infinite" : "none",
            }}
          >
            {listening ? "⏹" : "🎤"}
          </button>
        )}
        <button
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          style={{
            padding: "8px 14px",
            borderRadius: 10,
            border: "none",
            background: loading || !input.trim() ? "#e2e8f0" : "#1e3a5f",
            color: loading || !input.trim() ? "#94a3b8" : "#fff",
            fontWeight: 900,
            fontSize: 13,
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            flexShrink: 0,
            transition: "background 0.15s",
            height: 38,
          }}
        >
          {loading ? "…" : t("ai_send", lang)}
        </button>
        <style>{`@keyframes mic-pulse { 0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,0.3)} 50%{box-shadow:0 0 0 6px rgba(220,38,38,0)} }`}</style>
      </div>
    </div>
  );
}