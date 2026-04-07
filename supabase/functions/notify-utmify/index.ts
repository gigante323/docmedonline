import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const UTMIFY_ENDPOINT = "https://api.utmify.com.br/api-credentials/orders";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { order, status } = await req.json();

    if (!order || !status) {
      return new Response(JSON.stringify({ error: "order and status required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const utmifyToken = Deno.env.get("UTMIFY_API_TOKEN");
    if (!utmifyToken) {
      console.error("UTMIFY_API_TOKEN not configured");
      return new Response(JSON.stringify({ error: "Utmify token not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const createdAt = new Date(order.created_at || new Date())
      .toISOString()
      .replace("T", " ")
      .slice(0, 19);

    const approvedDate =
      status === "paid"
        ? new Date().toISOString().replace("T", " ").slice(0, 19)
        : null;

    const priceInCents = Math.round(Number(order.valor) * 100);
    const cpfDigits = String(order.cpf || "").replace(/\D/g, "");
    const phoneDigits = String(order.telefone || "").replace(/\D/g, "");

    const payload = {
      orderId: order.id,
      platform: "DocMedOnline",
      paymentMethod: "pix",
      status: status, // 'waiting_payment' | 'paid'
      createdAt: createdAt,
      approvedDate: approvedDate,
      refundedAt: null,
      customer: {
        name: order.nome_completo,
        email: order.email,
        phone: phoneDigits || null,
        document: cpfDigits || null,
        country: "BR",
      },
      products: [
        {
          id: order.tipo_atestado || "atestado",
          name: `Atestado Médico - ${order.tipo_atestado || "Online"}`,
          planId: null,
          planName: null,
          quantity: 1,
          priceInCents: priceInCents,
        },
      ],
      trackingParameters: {
        src: null,
        sck: null,
        utm_source: null,
        utm_campaign: null,
        utm_medium: null,
        utm_content: null,
        utm_term: null,
      },
      commission: {
        totalPriceInCents: priceInCents,
        gatewayFeeInCents: 0,
        userCommissionInCents: priceInCents,
        currency: "BRL",
      },
    };

    console.log(`Sending Utmify notification: status=${status}, orderId=${order.id}`);

    const response = await fetch(UTMIFY_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-token": utmifyToken,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.text();
    console.log(`Utmify response [${response.status}]: ${data}`);

    return new Response(JSON.stringify({ ok: true, utmifyStatus: response.status }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Utmify notification error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
