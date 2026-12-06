import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase/admin";
import { getEffectiveTier, TIER_LIMITS, type UserProfile } from "./supabase/subscription";

// Hard ceiling for paid plans so one account (or a stolen login) can't run up
// the AI bill. Far above what a tech uses in a day.
const PAID_DAILY_CAP = 300;

// Quick reads (nameplate, gauge photo) don't use up the free plan's daily AI
// queries; they have their own generous allowance instead.
const HELPER_DAILY_CAP = 25;

export type AiUsageKind = "query" | "helper";

/**
 * Counts one AI request for this user against their daily limit (server-side,
 * in the ai_usage table). Returns a 429 response to send back if they're over
 * the limit, or null if the request may proceed. Fails open on database errors
 * so a hiccup never locks a tech out in the field.
 */
export async function consumeAiQuota(userId: string, kind: AiUsageKind = "query"): Promise<NextResponse | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, subscription_tier, override_tier, override_expires_at, ai_consent_at")
      .eq("id", userId)
      .maybeSingle();

    // Apple 5.1.2(i): nothing goes to Anthropic/OpenAI until the user agrees.
    if (!profile || !(profile as { ai_consent_at?: string | null }).ai_consent_at) {
      const message = "AI features are off. Allow AI data sharing to use them (menu > AI data sharing).";
      return NextResponse.json(
        { ok: false, error: message, result: message, code: "ai_consent_required" },
        { status: 403 }
      );
    }

    const tier = getEffectiveTier((profile as UserProfile) || { id: userId, subscription_tier: "free" });
    const tierLimit = (TIER_LIMITS[tier] || TIER_LIMITS.solo).ai_queries_per_day;
    const isFree = Number.isFinite(tierLimit);
    const limit =
      kind === "helper" ? (isFree ? HELPER_DAILY_CAP : PAID_DAILY_CAP)
      : isFree ? tierLimit : PAID_DAILY_CAP;

    const { data, error } = await supabase.rpc("consume_ai_usage", { p_user_id: userId, p_limit: limit, p_kind: kind });
    if (error) {
      console.error("AI quota check failed (allowing request):", error.message);
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row?.allowed) return null;

    const message = kind === "helper"
      ? `Daily limit of ${limit} photo reads reached. It resets at midnight Eastern.`
      : isFree
      ? `You've used today's ${limit} free AI requests. They reset at midnight Eastern.`
      : "Daily AI limit reached for this account. It resets at midnight Eastern. Contact support if you need more.";
    return NextResponse.json(
      { ok: false, error: message, result: message, quotaExceeded: true, used: row?.used ?? limit, limit },
      { status: 429 }
    );
  } catch (err) {
    console.error("AI quota check error (allowing request):", err);
    return null;
  }
}
