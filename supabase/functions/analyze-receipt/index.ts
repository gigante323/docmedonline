const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VALID_VALUES = ["39.90", "49.90", "59.90", "69.90", "79.90", "89.90", "99.90"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { orderId, receiptUrl } = await req.json();

    if (!orderId || !receiptUrl) {
      return new Response(JSON.stringify({ error: "orderId and receiptUrl required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get order details to know the expected value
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

    // Determine if receipt is an image or PDF
    const isImage = /\.(jpg|jpeg|png|webp)$/i.test(receiptUrl);
    const isPdf = /\.pdf$/i.test(receiptUrl);

    let analysisResult: { hasValidValue: boolean; hasAgendamento: boolean; detectedValue: string | null };

    if (isImage) {
      // Use AI to analyze the image
      const aiResponse = await fetch("https://ai.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${lovableApiKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: `Você é um analisador de comprovantes de pagamento PIX. Analise a imagem e retorne APENAS um JSON com este formato exato:
{"hasValidValue": true/false, "detectedValue": "XX.XX" ou null, "hasAgendamento": true/false}

Valores válidos aceitos: ${VALID_VALUES.join(", ")}
- hasValidValue: true se encontrar algum dos valores válidos listados acima no comprovante
- detectedValue: o valor encontrado (formato XX.XX) ou null se não encontrado
- hasAgendamento: true se encontrar a palavra "agendamento" ou "agendado" no comprovante (isso indica pagamento programado, não realizado)

IMPORTANTE: Retorne APENAS o JSON, sem markdown, sem explicações.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Analise este comprovante de pagamento. O valor esperado é R$ ${Number(order.valor).toFixed(2).replace(".", ",")}. Verifique se contém um dos valores válidos e se contém a palavra "agendamento" ou "agendado".`,
                },
                {
                  type: "image_url",
                  image_url: { url: receiptUrl },
                },
              ],
            },
          ],
          max_tokens: 200,
        }),
      });

      if (!aiResponse.ok) {
        const errText = await aiResponse.text();
        console.error("AI API error:", errText);
        // Fallback: don't auto-approve, keep as receipt_uploaded for manual review
        await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
        return new Response(JSON.stringify({ 
          approved: false, 
          reason: "Análise automática indisponível. Aguarde aprovação manual.",
          status: "receipt_uploaded"
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const aiData = await aiResponse.json();
      const content = aiData.choices?.[0]?.message?.content || "";
      console.log("AI analysis raw:", content);

      // Parse AI response
      try {
        const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        analysisResult = JSON.parse(cleaned);
      } catch {
        console.error("Failed to parse AI response:", content);
        await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
        return new Response(JSON.stringify({ 
          approved: false, 
          reason: "Não foi possível analisar o comprovante automaticamente. Aguarde aprovação manual.",
          status: "receipt_uploaded"
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      // For PDFs, we can't analyze with vision easily, set for manual review
      await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        reason: "Comprovante em PDF recebido. Aguarde aprovação manual.",
        status: "receipt_uploaded"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Analysis result:", JSON.stringify(analysisResult));

    // Decision logic
    if (analysisResult.hasAgendamento && analysisResult.hasValidValue) {
      // Has value but it's a scheduled payment (agendamento) - REJECT
      await supabase.from("orders").update({ status: "rejected" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        rejected: true,
        reason: "O comprovante enviado é um agendamento, não um pagamento realizado. Por favor, realize o pagamento e envie o comprovante correto.",
        status: "rejected"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (analysisResult.hasValidValue) {
      // Valid payment - APPROVE and generate certificate
      await supabase.from("orders").update({ status: "paid" }).eq("id", orderId);
      
      // Trigger certificate generation
      try {
        await fetch(`${supabaseUrl}/functions/v1/generate-certificate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({ orderId }),
        });
      } catch (certErr) {
        console.error("Certificate generation error:", certErr);
      }

      return new Response(JSON.stringify({ 
        approved: true, 
        reason: "Pagamento confirmado! Seu atestado está sendo gerado.",
        status: "paid",
        detectedValue: analysisResult.detectedValue,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // No valid value found - manual review
    await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
    return new Response(JSON.stringify({ 
      approved: false, 
      reason: "Não foi possível identificar o valor do pagamento no comprovante. Aguarde aprovação manual ou envie um comprovante mais legível.",
      status: "receipt_uploaded"
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
