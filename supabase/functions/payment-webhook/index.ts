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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    console.log("Webhook received:", JSON.stringify(payload));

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
