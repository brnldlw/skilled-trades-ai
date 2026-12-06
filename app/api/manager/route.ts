import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const runtime = "nodejs";

async function getAuthedUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  );
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthedUser();
    if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Check user's role via company_memberships
    const { data: membership } = await supabase
      .from("company_memberships")
      .select("company_id, role, status")
      .eq("user_id", user.id)
      .eq("status", "active")
      .single();

    // Check profile for admin or manager override
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin, override_tier")
      .eq("id", user.id)
      .single();

    const isAdmin = profile?.is_admin === true;
    const isManager = membership?.role === "manager" ||
                      membership?.role === "owner" ||
                      membership?.role === "admin" ||
                      profile?.override_tier === "manager";

    if (!isAdmin && !isManager) {
      return NextResponse.json({
        error: "Manager access required. Contact support@myhvacrtool.com to request manager access for your account."
      }, { status: 403 });
    }

    const days = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get("days") || "30") || 30, 1), 3650);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    // Unit details live on `units` (joined through service_events.unit_id);
    // tech identity comes from `profiles`.
    let query = supabase
      .from("service_events")
      .select(`
        id, created_at, service_date, user_id, company_id,
        symptom, final_confirmed_cause, actual_fix_performed, parts_replaced,
        outcome_status, callback_occurred,
        units ( customer_name, site_name, equipment_type, manufacturer, model )
      `)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (!isAdmin) {
      if (!membership?.company_id) return NextResponse.json({ jobs: [], showTechIdentity: true });
      query = query.eq("company_id", membership.company_id);
    }

    const { data: rows, error: rowsError } = await query;
    if (rowsError) throw rowsError;

    const userIds = Array.from(new Set((rows || []).map((r: any) => r.user_id).filter(Boolean)));
    const emails: Record<string, string> = {};
    if (userIds.length) {
      const { data: people } = await supabase.from("profiles").select("id, email").in("id", userIds);
      for (const p of people || []) emails[p.id] = p.email || "";
    }

    const jobs = (rows || []).map((r: any) => {
      const unit = Array.isArray(r.units) ? r.units[0] : r.units;
      const email = emails[r.user_id] || "";
      return {
        id: r.id, created_at: r.created_at, service_date: r.service_date,
        user_id: r.user_id, company_id: r.company_id,
        tech_email: email, tech_name: email ? email.split("@")[0] : "",
        customer_name: unit?.customer_name ?? null, site_name: unit?.site_name ?? null,
        equipment_type: unit?.equipment_type ?? null, manufacturer: unit?.manufacturer ?? null,
        model: unit?.model ?? null,
        symptom: r.symptom, final_confirmed_cause: r.final_confirmed_cause,
        actual_fix_performed: r.actual_fix_performed, parts_replaced: r.parts_replaced,
        outcome_status: r.outcome_status, callback_occurred: r.callback_occurred,
      };
    });

    // Get company's tech identity setting
    let showTechIdentity = true;
    if (membership?.company_id) {
      const { data: company } = await supabase
        .from("companies")
        .select("show_tech_identity")
        .eq("id", membership.company_id)
        .single();
      if (company?.show_tech_identity === false) showTechIdentity = false;
    }

    // Managers always see full names, but respect setting for the response metadata
    return NextResponse.json({ jobs, showTechIdentity });

  } catch (err: any) {
    console.error("Manager API error:", err.message);
    return NextResponse.json({ error: err?.message }, { status: 500 });
  }
}