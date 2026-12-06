import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase/admin";
import { getEffectiveTier, TIER_LIMITS, type UserProfile } from "./supabase/subscription";

// Hard ceiling for paid plans so one account (or a stolen login) can't run up
// the AI bill. Far above what a tech uses in a day.
const PAID_DAILY_CAP = 300;

/**
 * Counts one AI request for this user against their daily limit (server-side,
 * in the ai_usage table). Returns a 429 response to send back if they're over
 * the limit, or null if the request may proceed. Fails open on database errors
 * so a hiccup never locks a tech out in the field.
 */
export async function consumeAiQuota(userId: string): Promise<NextResponse | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, subscription_tier, override_tier, override_expires_at")
      .eq("id", userId)
      .maybeSingle();

    const tier = getEffectiveTier((profile as UserProfile) || { id: userId, subscription_tier: "free" });
    const tierLimit = (TIER_LIMITS[tier] || TIER_LIMITS.solo).ai_queries_per_day;
    const limit = Number.isFinite(tierLimit) ? tierLimit : PAID_DAILY_CAP;

    const { data, error } = await supabase.rpc("consume_ai_usage", { p_user_id: userId, p_limit: limit });
    if (error) {
      console.error("AI quota check failed (allowing request):", error.message);
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row?.allowed) return null;

    const isFree = Number.isFinite(tierLimit);
    const message = isFree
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
