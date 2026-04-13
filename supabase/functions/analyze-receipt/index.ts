const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VALID_VALUES = [39.90, 49.90, 59.90, 69.90, 79.90, 89.90, 99.90];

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

    // Get order details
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

    const isImage = /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(receiptUrl);

    if (!isImage) {
      // PDFs go to manual review
      await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        reason: "Comprovante em PDF recebido. Aguarde aprovação manual.",
        status: "receipt_uploaded"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const expectedValue = Number(order.valor).toFixed(2);
    const validValuesStr = VALID_VALUES.map(v => `R$ ${v.toFixed(2).replace(".", ",")}`).join(", ");

    // Use AI to analyze the image - thorough but fast with gemini-2.5-flash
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
            content: `Você é um analisador especialista de comprovantes de pagamento PIX brasileiro. Sua tarefa é analisar minuciosamente a imagem do comprovante.

RETORNE APENAS um JSON puro (sem markdown, sem crases, sem explicação):
{"value_found": number ou null, "is_agendamento": boolean, "is_valid_receipt": boolean}

REGRAS DE ANÁLISE:
1. VALOR: Procure o valor principal da transação (valor transferido/pago). Valores válidos aceitos: ${validValuesStr}. Considere variações como "39,90", "R$39,90", "R$ 39.90". Retorne o número em formato decimal (ex: 39.90). Se encontrar o valor exato ou muito próximo (diferença de centavos), considere válido.

2. AGENDAMENTO: Verifique CUIDADOSAMENTE se o comprovante contém as palavras "agendamento", "agendado", "agendada", "programado", "programada", "será realizado" ou qualquer indicação de que o pagamento foi APENAS AGENDADO e não efetivamente realizado. Se sim, is_agendamento = true.

3. COMPROVANTE VÁLIDO: is_valid_receipt = true se a imagem parece ser um comprovante de pagamento PIX real (tem dados bancários, valor, data, chave PIX, etc). Marque false se for screenshot aleatório, imagem irrelevante ou documento que não é comprovante.

Seja preciso e criterioso. Em caso de dúvida sobre o valor, retorne null. Em caso de dúvida sobre agendamento, assuma false.`
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analise este comprovante de pagamento PIX. O valor esperado é R$ ${expectedValue.replace(".", ",")}. Extraia o valor pago, verifique se é agendamento e se é um comprovante válido.`,
              },
              {
                type: "image_url",
                image_url: { url: receiptUrl },
              },
            ],
          },
        ],
        max_tokens: 150,
        temperature: 0.1,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI API error:", errText);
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

    let analysis: { value_found: number | null; is_agendamento: boolean; is_valid_receipt: boolean };
    try {
      const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      analysis = JSON.parse(cleaned);
    } catch {
      console.error("Failed to parse AI response:", content);
      await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        reason: "Não foi possível analisar o comprovante. Aguarde aprovação manual.",
        status: "receipt_uploaded"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Analysis result:", JSON.stringify(analysis));

    // Check if it's not even a valid receipt
    if (!analysis.is_valid_receipt) {
      await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        reason: "A imagem enviada não parece ser um comprovante de pagamento válido. Envie uma foto ou screenshot do comprovante PIX.",
        status: "receipt_uploaded"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check for agendamento - REJECT
    if (analysis.is_agendamento) {
      await supabase.from("orders").update({ status: "rejected" }).eq("id", orderId);
      return new Response(JSON.stringify({ 
        approved: false, 
        rejected: true,
        reason: "O comprovante enviado é um agendamento de pagamento, e não um pagamento realizado. Por favor, efetue o pagamento PIX e envie o comprovante de transferência concluída.",
        status: "rejected"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if value matches any valid value
    const valueFound = analysis.value_found;
    const isValidValue = valueFound !== null && VALID_VALUES.some(v => Math.abs(v - valueFound) < 0.05);

    if (isValidValue) {
      // APPROVE - value matches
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
        detectedValue: valueFound,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Value not found or doesn't match - manual review
    await supabase.from("orders").update({ status: "receipt_uploaded" }).eq("id", orderId);
    return new Response(JSON.stringify({ 
      approved: false, 
      reason: "Não foi possível confirmar o valor do pagamento automaticamente. Aguarde aprovação manual ou entre em contato pelo suporte.",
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
