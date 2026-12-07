import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSessionUser } from "../../lib/supabase/admin";

export const runtime = "nodejs";

// Lets users flag an AI answer as wrong, unsafe or offensive
// (Google Play AI-Generated Content policy; also good practice for App Store).
const REASONS = new Set(["wrong", "unsafe", "offensive", "other"]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const reason = String(body?.reason || "");
  if (!REASONS.has(reason)) return NextResponse.json({ ok: false, error: "Pick a reason." }, { status: 400 });
  const { error } = await getSupabaseAdmin().from("ai_reports").insert({
    user_id: user.id,
    feature: String(body?.feature || "ai-chat").slice(0, 60),
    reason,
    note: body?.note ? String(body.note).slice(0, 1000) : null,
    content: body?.content ? String(body.content).slice(0, 8000) : null,
  });
  if (error) return NextResponse.json({ ok: false, error: "Could not save report." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
