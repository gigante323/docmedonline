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
    const { orderId } = await req.json();
    if (!orderId) {
      return new Response(JSON.stringify({ error: "orderId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // First check current order status in DB
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("status, pdf_url")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If already paid/completed, return immediately
    if (order.status === "paid" || order.status === "completed" || order.status === "approved") {
      return new Response(JSON.stringify({ 
        status: order.status, 
        pdf_url: order.pdf_url,
        paid: true 
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Otherwise return current status from DB
    return new Response(JSON.stringify({ 
      status: order.status, 
      pdf_url: order.pdf_url,
      paid: false 
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Check payment error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
