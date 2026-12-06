import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSessionUser } from "../../../lib/supabase/admin";

export const runtime = "nodejs";

// Records the user's explicit permission to send job data and photos to the
// third-party AI providers (Anthropic, OpenAI). Required by App Store
// Guideline 5.1.2(i). Every AI route checks this before sending anything.

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });
  const { data } = await getSupabaseAdmin()
    .from("profiles").select("ai_consent_at").eq("id", user.id).maybeSingle();
  return NextResponse.json({ ok: true, consented: !!data?.ai_consent_at, consentedAt: data?.ai_consent_at ?? null });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const agree = body?.agree === true;
  const supabase = getSupabaseAdmin();
  // Make sure a profile row exists (signup trigger normally creates it).
  await supabase.from("profiles").upsert({ id: user.id, email: user.email ?? null }, { onConflict: "id", ignoreDuplicates: true });
  const { error } = await supabase
    .from("profiles")
    .update({ ai_consent_at: agree ? new Date().toISOString() : null })
    .eq("id", user.id);
  if (error) {
    console.error("ai-consent update failed:", error.message);
    return NextResponse.json({ ok: false, error: "Couldn't save your choice. Try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, consented: agree });
}
