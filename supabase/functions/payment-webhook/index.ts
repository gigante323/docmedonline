import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function mapFreepayStatus(status: string): string {
  const upper = (status || "").toUpperCase();
  switch (upper) {
    case "PAGO":
    case "PAID":
    case "APPROVED":
    case "CAPTURED":
      return "paid";
    case "RECUSADO":
    case "REFUSED":
    case "REJECTED":
    case "FAILED":
      return "rejected";
    case "REEMBOLSADO":
    case "REFUNDED":
    case "ESTORNO":
    case "ESTORNO PRÉVIO":
      return "refunded";
    case "EXPIRADO":
    case "EXPIRED":
      return "expired";
    case "ERRO":
    case "ERROR":
      return "error";
    case "PENDING":
    case "PENDENTE":
    case "WAITING_PAYMENT":
      return "awaiting_payment";
    default:
      return "pending";
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const rawBody = await req.text();

    // Verify FreePay webhook signature (HMAC-SHA256 of raw body)
    const webhookSecret = Deno.env.get("FREEPAY_WEBHOOK_SECRET");
    if (!webhookSecret) {
      console.error("FREEPAY_WEBHOOK_SECRET not configured - rejecting webhook");
      return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const providedSig = (
      req.headers.get("x-freepay-signature") ||
      req.headers.get("x-signature") ||
      req.headers.get("x-webhook-signature") ||
      req.headers.get("signature") ||
      ""
    ).replace(/^sha256=/i, "").trim().toLowerCase();

    const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);

    if (!providedSig || !timingSafeEqual(providedSig, expectedSig)) {
      console.warn("Invalid webhook signature - rejected", {
        provided: providedSig ? providedSig.slice(0, 8) + "..." : "(missing)",
      });
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = JSON.parse(rawBody);
    console.log("Webhook received (verified) for event:", payload?.event || payload?.type || "unknown");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // FreePay webhook payload - extract order_id and status
    const orderId =
      payload?.metadata?.order_id ||
      payload?.transaction?.metadata?.order_id ||
      payload?.MetaData?.order_id ||
      payload?.ExternalId ||
      payload?.externalId ||
      payload?.external_id ||
      payload?.transaction?.external_id;
    const status = payload?.Status || payload?.status || payload?.transaction?.status;

    if (!orderId) {
      console.log("No order_id in webhook payload");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const internalStatus = mapFreepayStatus(status);

    await supabase
      .from("orders")
      .update({
        status: internalStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    console.log(`Order ${orderId} updated to ${internalStatus} (raw: ${status})`);

    // If paid, auto-generate certificate and notify Utmify
    if (internalStatus === "paid") {
      const { data: orderData } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();

      try {
        await fetch(`${supabaseUrl}/functions/v1/notify-utmify`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            authorization: `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({ order: orderData, status: "paid" }),
        });
        console.log(`Utmify notified: paid for order ${orderId}`);
      } catch (e) {
        console.error("Failed to notify Utmify:", e);
      }

      try {
        await fetch(`${supabaseUrl}/functions/v1/generate-certificate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            authorization: `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({ orderId }),
        });
        console.log(`Certificate generation triggered for order ${orderId}`);
      } catch (e) {
        console.error("Failed to trigger certificate generation:", e);
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
