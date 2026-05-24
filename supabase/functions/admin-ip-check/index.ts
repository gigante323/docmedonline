// Decides whether the caller's IP is allowed into the admin panel.
// Behavior:
//  - If admin_allowed_ips is empty AND caller is an authenticated admin,
//    auto-whitelist their IP (bootstrap).
//  - Otherwise: allowed only if caller's IP exists in admin_allowed_ips.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

const admin = createClient(supabaseUrl, serviceKey);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function extractIp(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    null
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const ip = extractIp(req);
  if (!ip) return json(400, { allowed: false, ip: null, reason: "no_ip" });

  // Resolve caller identity (optional - only used for bootstrap)
  let userId: string | null = null;
  let isAdmin = false;
  const authHeader = req.headers.get("Authorization");
  if (authHeader) {
    try {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userRes } = await userClient.auth.getUser();
      userId = userRes?.user?.id ?? null;
      if (userId) {
        const { data: roleRows } = await admin
          .from("user_roles")
          .select("role")
          .eq("user_id", userId);
        isAdmin = !!roleRows?.some(
          (r: any) => r.role === "admin" || r.role === "vercel_admin",
        );
      }
    } catch {
      // ignore
    }
  }

  const { data: rows, error } = await admin
    .from("admin_allowed_ips")
    .select("ip");
  if (error) return json(500, { allowed: false, ip, reason: error.message });

  const list = (rows ?? []).map((r: any) => r.ip);

  // Bootstrap: empty list + caller is authenticated admin → whitelist them.
  if (list.length === 0) {
    if (isAdmin) {
      await admin.from("admin_allowed_ips").insert({
        ip,
        label: "Auto: primeiro acesso",
        added_by: userId,
      });
      return json(200, { allowed: true, ip, bootstrap: true });
    }
    // Empty list and not authenticated yet: allow login attempt; admin will
    // bootstrap on the next request after authenticating.
    return json(200, { allowed: true, ip, bootstrap: true, pending: true });
  }

  const allowed = list.includes(ip);
  return json(200, { allowed, ip });
});
