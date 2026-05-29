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

    // Fetch order
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Idempotência: não criar nova cobrança se pedido já está pago
    if (order.status === "paid") {
      return new Response(
        JSON.stringify({ error: "Order already paid" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Idempotência: reaproveitar PIX já gerado se ainda válido (<25 min)
    if (order.pix_copy_paste && order.pix_generated_at) {
      const ageMs = Date.now() - new Date(order.pix_generated_at).getTime();
      const PIX_TTL_MS = 25 * 60 * 1000;
      if (ageMs < PIX_TTL_MS) {
        console.log(`Reusing existing PIX for order ${orderId} (age ${Math.round(ageMs / 1000)}s)`);
        return new Response(
          JSON.stringify({
            pixCopyPaste: order.pix_copy_paste,
            pixQrCodeBase64: order.pix_qr_code_base64 || "",
            transactionId: order.pix_transaction_id || null,
            reused: true,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const publicKey = Deno.env.get("FREEPAY_PUBLIC_KEY")!;
    const secretKey = Deno.env.get("FREEPAY_SECRET_KEY")!;
    const authHeader =
      "Basic " + btoa(`${publicKey}:${secretKey}`);

    // Amount in cents
    const amountCents = Math.round(order.valor * 100);

    // Extract CPF digits
    const cpfDigits = order.cpf.replace(/\D/g, "");

    const postbackUrl = `${supabaseUrl}/functions/v1/payment-webhook`;

    const body = {
      amount: amountCents,
      payment_method: "pix",
      postback_url: postbackUrl,
      external_id: orderId,
      customer: {
        name: order.nome_completo,
        email: order.email,
        phone: order.telefone.replace(/\D/g, ""),
        document: {
          type: "cpf",
          number: cpfDigits,
        },
      },
      items: [
        {
          title: "Atestado Médico Online",
          unit_price: amountCents,
          quantity: 1,
          tangible: false,
        },
      ],
      metadata: {
        order_id: orderId,
      },
    };

    const response = await fetch(
      "https://api.freepaybrasil.com/v1/payment-transaction/create",
      {
        method: "POST",
        headers: {
          authorization: authHeader,
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("FreePay error status:", response.status);
      return new Response(
        JSON.stringify({ error: "Payment gateway error" }),
        {
          status: response.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("FreePay response ok, status:", response.status);

    // FreePay wraps the payload under `data` and may also return flat shapes
    const root = data?.data ?? data;
    const pix = root?.pix ?? root?.transaction?.pix ?? {};
    const pixCopyPaste =
      pix.qr_code ||
      pix.qrcode ||
      pix.payload ||
      pix.copy_and_paste ||
      root?.qr_code ||
      root?.qrcode ||
      root?.payload ||
      "";
    const pixQrCodeBase64 =
      pix.qr_code_base64 ||
      pix.qrcode_image ||
      pix.qrCodeBase64 ||
      root?.qr_code_base64 ||
      root?.qr_code_image ||
      "";
    const transactionId =
      root?.id || root?.transaction?.id || root?.transaction_id || null;


    await supabase
      .from("orders")
      .update({
        status: "awaiting_payment",
        pix_copy_paste: pixCopyPaste || null,
        pix_qr_code_base64: pixQrCodeBase64 || null,
        pix_transaction_id: transactionId,
        pix_generated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    // Notify Utmify - waiting_payment
    try {
      await fetch(`${supabaseUrl}/functions/v1/notify-utmify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ order, status: "waiting_payment" }),
      });
      console.log(`Utmify notified: waiting_payment for order ${orderId}`);
    } catch (e) {
      console.error("Failed to notify Utmify:", e);
    }

    return new Response(
      JSON.stringify({
        pixCopyPaste,
        pixQrCodeBase64,
        transactionId,
        raw: data,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
