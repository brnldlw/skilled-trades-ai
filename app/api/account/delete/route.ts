import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSessionUser } from "../../../lib/supabase/admin";

export const runtime = "nodejs";

// Permanently deletes the logged-in user's account (Apple 5.1.1(v) / Google Play
// account-deletion requirement). Cancels any Stripe subscriptions first so a
// deleted user is never billed again. Personal units, job records, photos and
// PM forms are deleted; company-owned records stay with the company.
export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not logged in." }, { status: 401 });

  const supabase = getSupabaseAdmin();

  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("stripe_subscription_id, estimator_subscription_id")
      .eq("id", user.id)
      .maybeSingle();

    const subIds = [profile?.stripe_subscription_id, profile?.estimator_subscription_id].filter(Boolean) as string[];
    if (subIds.length && process.env.STRIPE_SECRET_KEY) {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      for (const id of subIds) {
        try { await stripe.subscriptions.cancel(id); }
        catch (e: any) { if (e?.code !== "resource_missing") throw e; }
      }
    }

    // Personal (non-company) units and job records. Deleting a unit cascades to
    // its service events and components. Company-owned records stay with the company.
    {
      const { error } = await supabase.from("service_events").delete().eq("user_id", user.id).is("company_id", null);
      if (error) console.error("account delete: service_events:", error.message);
    }
    {
      const { error } = await supabase.from("units").delete().eq("user_id", user.id).is("company_id", null);
      if (error) console.error("account delete: units:", error.message);
    }

    // Personal rows. Failures here are logged, not fatal.
    for (const table of ["refrigerant_log", "saved_units", "pm_forms", "company_memberships"]) {
      const { error } = await supabase.from(table).delete().eq("user_id", user.id);
      if (error) console.error(`account delete: ${table}:`, error.message);
    }

    // Uploaded files: photos live under "<userId>/", PM forms under "pm-forms/<userId>/".
    for (const [bucket, prefix] of [["service-event-photos", user.id], ["pm-forms", `pm-forms/${user.id}`]] as const) {
      try {
        for (;;) {
          const { data: files } = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
          if (!files?.length) break;
          const { error } = await supabase.storage.from(bucket).remove(files.map(f => `${prefix}/${f.name}`));
          if (error) { console.error(`account delete: storage ${bucket}:`, error.message); break; }
          if (files.length < 100) break;
        }
      } catch (e: any) {
        console.error(`account delete: storage ${bucket}:`, e?.message || e);
      }
    }
    const { error: profErr } = await supabase.from("profiles").delete().eq("id", user.id);
    if (profErr) console.error("account delete: profiles:", profErr.message);

    const { error: authErr } = await supabase.auth.admin.deleteUser(user.id);
    if (authErr) throw authErr;

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("account delete failed:", err?.message || err);
    return NextResponse.json(
      { ok: false, error: "Couldn't delete your account. Email support@myhvacrtool.com and we'll do it within 48 hours." },
      { status: 500 }
    );
  }
}
