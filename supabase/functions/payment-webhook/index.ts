import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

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

    // FreePay sends status updates - extract order_id from metadata
    const orderId = payload?.metadata?.order_id || payload?.transaction?.metadata?.order_id;
    const status = payload?.status || payload?.transaction?.status;

    if (!orderId) {
      console.log("No order_id in webhook payload");
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Map FreePay status to our internal status
    let internalStatus = "pending";
    const lowerStatus = (status || "").toLowerCase();
    
    if (lowerStatus === "paid" || lowerStatus === "approved" || lowerStatus === "captured") {
      internalStatus = "paid";
    } else if (lowerStatus === "refused" || lowerStatus === "rejected" || lowerStatus === "failed") {
      internalStatus = "rejected";
    } else if (lowerStatus === "refunded") {
      internalStatus = "refunded";
    } else if (lowerStatus === "pending" || lowerStatus === "waiting_payment") {
      internalStatus = "awaiting_payment";
    }

    await supabase
      .from("orders")
      .update({
        status: internalStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    console.log(`Order ${orderId} updated to ${internalStatus}`);

    // If paid, auto-generate certificate and notify Utmify
    if (internalStatus === "paid") {
      // Fetch order data for Utmify notification
      const { data: orderData } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();

      // Notify Utmify - paid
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
