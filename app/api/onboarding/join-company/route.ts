import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSessionUser } from "../../../lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const joinCode = String(body?.joinCode || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(joinCode)) {
      return NextResponse.json({ ok: false, error: "Invalid join code." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: company } = await supabase
      .from("companies").select("id, display_name").eq("join_code", joinCode).maybeSingle();
    if (!company) {
      return NextResponse.json(
        { ok: false, error: "Join code not found. Double-check the code with your manager." },
        { status: 404 }
      );
    }

    // Trial only for users who don't have a profile yet — never touch a paid one.
    const trialExpiry = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        override_tier: "solo",
        override_expires_at: trialExpiry,
        override_note: "14-day free trial — auto-granted on signup",
        subscription_tier: "free",
        subscription_status: "trial",
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    // The signup trigger creates a bare free profile, so also grant the trial to
    // profiles that have never had a trial or a subscription.
    await supabase.from("profiles")
      .update({
        override_tier: "solo",
        override_expires_at: trialExpiry,
        override_note: "14-day free trial — auto-granted on signup",
        subscription_status: "trial",
      })
      .eq("id", user.id)
      .eq("subscription_tier", "free")
      .is("override_tier", null)
      .is("stripe_subscription_id", null);

    const { data: existing } = await supabase
      .from("company_memberships").select("id, status")
      .eq("user_id", user.id).eq("company_id", company.id).maybeSingle();

    if (existing) {
      // Don't let someone a manager removed rejoin themselves with an old code.
      if (existing.status !== "active") {
        return NextResponse.json(
          { ok: false, error: "Your access to this company was removed. Ask your manager to re-add you." },
          { status: 403 }
        );
      }
    } else {
      const { error: memberError } = await supabase.from("company_memberships").insert({
        user_id: user.id, company_id: company.id, role: "tech", status: "active",
      });
      if (memberError) {
        console.error("join-company insert error:", memberError.message);
        return NextResponse.json({ ok: false, error: "Failed to join company." }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true, company: { id: company.id, display_name: company.display_name } });
  } catch (err) {
    console.error("join-company error:", err);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
