import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { getSupabaseAdmin, getSessionUser } from "../../../lib/supabase/admin";
import { sendWelcomeEmail } from "../../../lib/emailService";

// A brand-new signup may not have a session yet (email confirmation), so we
// accept a userId from the body ONLY if that account was created in the last
// 15 minutes and has no company yet. Otherwise the caller must be logged in
// as that user. This stops anyone from rewriting another user's profile.
const NEW_SIGNUP_WINDOW_MS = 15 * 60 * 1000;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeJoinCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return s;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const companyName = String(body?.companyName || "").trim().slice(0, 120);
    if (!companyName) {
      return NextResponse.json({ ok: false, error: "Company name is required." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const sessionUser = await getSessionUser();
    let userId: string;
    let email: string | null;
    let isNewSignup = false;

    if (sessionUser) {
      userId = sessionUser.id;
      email = sessionUser.email ?? null;
    } else {
      const claimedId = String(body?.userId || "").trim();
      if (!claimedId) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });
      const { data, error } = await supabase.auth.admin.getUserById(claimedId);
      const created = data?.user?.created_at ? new Date(data.user.created_at).getTime() : 0;
      if (error || !data?.user || Date.now() - created > NEW_SIGNUP_WINDOW_MS) {
        return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });
      }
      userId = data.user.id;
      email = data.user.email ?? null;
      isNewSignup = true;
    }

    // One company per user through this route — blocks takeover/replay.
    const { data: existingMembership } = await supabase
      .from("company_memberships").select("id").eq("user_id", userId).limit(1);
    if (existingMembership && existingMembership.length > 0) {
      return NextResponse.json({ ok: false, error: "You already belong to a company." }, { status: 409 });
    }

    // Create the profile with a 14-day trial ONLY if it doesn't exist yet.
    // Never overwrite an existing profile (that would wipe a paid tier).
    const trialExpiry = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        email,
        override_tier: "solo",
        override_expires_at: trialExpiry,
        override_note: "14-day free trial — auto-granted on signup",
        subscription_tier: "free",
        subscription_status: "trial",
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    if (profileError) {
      console.error("create-company profile error:", profileError.message);
      return NextResponse.json({ ok: false, error: "Could not set up your profile." }, { status: 500 });
    }
    // The signup trigger creates a bare free profile, so also grant the trial to
    // profiles that have never had a trial or a subscription.
    await supabase.from("profiles")
      .update({
        override_tier: "solo",
        override_expires_at: trialExpiry,
        override_note: "14-day free trial — auto-granted on signup",
        subscription_status: "trial",
      })
      .eq("id", userId)
      .eq("subscription_tier", "free")
      .is("override_tier", null)
      .is("stripe_subscription_id", null);

    const companyId = crypto.randomUUID();
    const normalizedName = companyName.toLowerCase().replace(/\s+/g, " ").trim();
    let joinCode = "";
    let companyError: { message: string; code?: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      joinCode = makeJoinCode();
      const { error } = await supabase.from("companies").insert({
        id: companyId,
        legal_name: companyName,
        display_name: companyName,
        normalized_name: normalizedName,
        join_code: joinCode,
      });
      companyError = error;
      if (!error || error.code !== "23505") break; // retry only on duplicate join code
    }
    if (companyError) {
      console.error("create-company insert error:", companyError.message);
      return NextResponse.json({ ok: false, error: "Could not create company." }, { status: 500 });
    }

    const { error: membershipError } = await supabase.from("company_memberships").insert({
      user_id: userId, company_id: companyId, role: "admin", status: "active",
    });
    if (membershipError) {
      console.error("create-company membership error:", membershipError.message);
      return NextResponse.json({ ok: false, error: "Could not add you to the company." }, { status: 500 });
    }

    if (isNewSignup && email) {
      const firstName = String(body?.firstName || "").trim().slice(0, 50);
      await sendWelcomeEmail({ to: email, firstName }).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      company: { id: companyId, display_name: companyName, normalized_name: normalizedName, join_code: joinCode },
    });
  } catch (err) {
    console.error("create-company error:", err);
    return NextResponse.json({ ok: false, error: "Something went wrong." }, { status: 500 });
  }
}
