const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as pdfjsLib from "npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs";

const VALID_VALUES = [39.9, 49.9, 59.9, 69.9, 79.9, 89.9, 99.9];
const AGENDAMENTO_TERMS = [
  "agendamento",
  "agendado",
  "agendada",
  "pagamento agendado",
  "data prevista de pagamento",
  "programado",
  "programada",
  "sera realizado",
  "será realizado",
];
const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

type ReceiptAnalysis = {
  value_found: number | null;
  is_agendamento: boolean;
  is_valid_receipt: boolean;
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const compactText = (text: string) => normalizeText(text).replace(/\s+/g, "");

const detectAgendamento = (text: string) => {
  const normalized = normalizeText(text);
  return AGENDAMENTO_TERMS.some((term) => normalized.includes(normalizeText(term)));
};

const detectValidValue = (text: string): number | null => {
  const compact = compactText(text);

  for (const value of VALID_VALUES) {
    const fixed = value.toFixed(2);
    const br = fixed.replace(".", ",");
    const patterns = [fixed, br, `r$${fixed}`, `r$${br}`];

    if (patterns.some((pattern) => compact.includes(pattern.replace(/\s+/g, "")))) {
      return value;
    }
  }

  return null;
};

const looksLikeReceiptText = (text: string) => {
  const normalized = normalizeText(text);
  const signals = ["pix", "comprovante", "valor", "pagamento", "instituicao", "cpf", "cnpj", "data"];
  return signals.filter((signal) => normalized.includes(signal)).length >= 3;
};

const parseAiResponse = (content: string): ReceiptAnalysis => {
  const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  return JSON.parse(cleaned);
};

async function extractPdfText(receiptUrl: string) {
  const pdfResponse = await fetch(receiptUrl);

  if (!pdfResponse.ok) {
    throw new Error(`Failed to download PDF (${pdfResponse.status})`);
  }

  const pdfBytes = new Uint8Array(await pdfResponse.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes,
    disableFontFace: true,
    isEvalSupported: false,
    useSystemFonts: false,
    useWorkerFetch: false,
    stopAtErrors: false,
  });

  const pdf = await loadingTask.promise;
  let extractedText = "";

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");

    extractedText += `${pageText}\n`;
  }

  return extractedText.trim();
}

async function analyzeReceiptWithAI({
  lovableApiKey,
  expectedValue,
  validValuesStr,
  receiptUrl,
  extractedText,
}: {
  lovableApiKey: string;
  expectedValue: string;
  validValuesStr: string;
  receiptUrl?: string;
  extractedText?: string;
}): Promise<ReceiptAnalysis> {
  const userContent = extractedText
    ? `Analise o TEXTO extraído de um comprovante PIX. O valor esperado é R$ ${expectedValue.replace(".", ",")}. Texto extraído:\n\n${extractedText}`
    : [
        {
          type: "text",
          text: `Analise este comprovante de pagamento PIX. O valor esperado é R$ ${expectedValue.replace(".", ",")}. Extraia o valor pago, verifique se é agendamento e se é um comprovante válido.`,
        },
        {
          type: "image_url",
          image_url: { url: receiptUrl! },
        },
      ];

  const aiResponse = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${lovableApiKey}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content: `Você é um analisador especialista de comprovantes de pagamento PIX brasileiro. Sua tarefa é analisar minuciosamente o comprovante.

RETORNE APENAS um JSON puro (sem markdown, sem crases, sem explicação):
{"value_found": number ou null, "is_agendamento": boolean, "is_valid_receipt": boolean}

REGRAS DE ANÁLISE:
1. VALOR: Procure o valor principal da transação. Valores válidos aceitos: ${validValuesStr}. Considere variações como "39,90", "R$39,90", "R$ 39.90".
2. AGENDAMENTO: Retorne is_agendamento = true SOMENTE se o comprovante contiver EXPLICITAMENTE uma das seguintes palavras/frases: "agendamento", "agendado", "agendada", "programado", "programada", "data prevista de pagamento", "pagamento agendado", "será realizado". Se NENHUMA dessas palavras aparecer no comprovante, retorne is_agendamento = false. NÃO infira agendamento por data futura ou qualquer outro motivo - apenas pela presença explícita dessas palavras.
3. COMPROVANTE VÁLIDO: true se parecer um comprovante PIX real (contém informações como valor, data, instituição, etc).
4. Em caso de dúvida sobre agendamento, prefira false (só marque true se a palavra estiver claramente visível). Em caso de dúvida sobre valor, retorne null.`,
        },
        {
          role: "user",
          content: userContent,
        },
      ],
      max_tokens: 180,
      temperature: 0.1,
    }),
  });

  if (!aiResponse.ok) {
    const errText = await aiResponse.text();
    throw new Error(`AI gateway error (${aiResponse.status}): ${errText}`);
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content || "";
  console.log("AI analysis raw:", content);
  return parseAiResponse(content);
}

async function setOrderStatus(supabase: ReturnType<typeof createClient>, orderId: string, status: string) {
  await supabase.from("orders").update({ status }).eq("id", orderId);
}

async function approveOrder({
  supabase,
  supabaseUrl,
  supabaseKey,
  orderId,
  valueFound,
}: {
  supabase: ReturnType<typeof createClient>;
  supabaseUrl: string;
  supabaseKey: string;
  orderId: string;
  valueFound: number;
}) {
  await setOrderStatus(supabase, orderId, "paid");

  try {
    const certResponse = await fetch(`${supabaseUrl}/functions/v1/generate-certificate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({ orderId }),
    });

    if (!certResponse.ok) {
      console.error("Certificate generation failed:", await certResponse.text());
    }
  } catch (certErr) {
    console.error("Certificate generation error:", certErr);
  }

  return jsonResponse({
    approved: true,
    reason: "Pagamento confirmado! Seu atestado está sendo gerado.",
    status: "paid",
    detectedValue: valueFound,
  });
}

async function manualReview(supabase: ReturnType<typeof createClient>, orderId: string, reason: string) {
  await setOrderStatus(supabase, orderId, "receipt_uploaded");
  return jsonResponse({
    approved: false,
    reason,
    status: "receipt_uploaded",
  });
}

async function rejectOrder(supabase: ReturnType<typeof createClient>, orderId: string, reason: string) {
  await supabase.from("orders").update({ status: "rejected", receipt_url: null }).eq("id", orderId);
  return jsonResponse({
    approved: false,
    rejected: true,
    reason,
    status: "rejected",
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { orderId, receiptUrl } = await req.json();

    if (!orderId || !receiptUrl) {
      return jsonResponse({ error: "orderId and receiptUrl required" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      return jsonResponse({ error: "Backend secrets not configured" }, 500);
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: "Order not found" }, 404);
    }

    // Receipts bucket is private. If the caller passed a storage object key
    // (not an http url), mint a short-lived signed URL so downstream fetch/AI
    // calls can read it.
    let receiptFetchUrl = receiptUrl as string;
    if (!/^https?:\/\//i.test(receiptFetchUrl)) {
      const { data: signed, error: signErr } = await supabase
        .storage
        .from("receipts")
        .createSignedUrl(receiptFetchUrl, 60 * 10);
      if (signErr || !signed?.signedUrl) {
        return jsonResponse({ error: "Failed to access receipt" }, 500);
      }
      receiptFetchUrl = signed.signedUrl;
    }

    const expectedValue = Number(order.valor).toFixed(2);
    const validValuesStr = VALID_VALUES.map((value) => `R$ ${value.toFixed(2).replace(".", ",")}`).join(", ");
    const isPdf = /\.pdf(\?.*)?$/i.test(receiptFetchUrl) || /\.pdf$/i.test(receiptUrl);

    if (isPdf) {
      try {
        const extractedText = await extractPdfText(receiptFetchUrl);
        console.log("PDF extracted text:", extractedText.slice(0, 3000));

        if (extractedText) {
          const detectedValue = detectValidValue(extractedText);
          const hasAgendamento = detectAgendamento(extractedText);
          const validReceipt = looksLikeReceiptText(extractedText);

          console.log(
            "PDF heuristic result:",
            JSON.stringify({ detectedValue, hasAgendamento, validReceipt }),
          );

          if (hasAgendamento) {
            return await rejectOrder(
              supabase,
              orderId,
              "O comprovante enviado é um agendamento de pagamento, e não um pagamento realizado. Por favor, efetue o pagamento PIX e envie novamente o comprovante da transferência concluída.",
            );
          }

          if (validReceipt && detectedValue !== null) {
            return await approveOrder({
              supabase,
              supabaseUrl,
              supabaseKey,
              orderId,
              valueFound: detectedValue,
            });
          }

          const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
          if (lovableApiKey) {
            const analysis = await analyzeReceiptWithAI({
              lovableApiKey,
              expectedValue,
              validValuesStr,
              extractedText,
            });

            console.log("PDF AI analysis result:", JSON.stringify(analysis));

            if (analysis.is_agendamento) {
              return await rejectOrder(
                supabase,
                orderId,
                "O comprovante enviado é um agendamento de pagamento, e não um pagamento realizado. Por favor, efetue o pagamento PIX e envie novamente o comprovante da transferência concluída.",
              );
            }

            const isValidValue =
              analysis.value_found !== null && VALID_VALUES.some((value) => Math.abs(value - analysis.value_found!) < 0.05);

            if (analysis.is_valid_receipt && isValidValue) {
              return await approveOrder({
                supabase,
                supabaseUrl,
                supabaseKey,
                orderId,
                valueFound: analysis.value_found!,
              });
            }
          }
        }
      } catch (pdfError) {
        console.error("PDF analysis error:", pdfError);
      }

      return await manualReview(
        supabase,
        orderId,
        "Não foi possível identificar com confiança se o PDF representa um pagamento concluído. Aguarde aprovação manual.",
      );
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return await manualReview(
        supabase,
        orderId,
        "Análise automática indisponível. Aguarde aprovação manual.",
      );
    }

    let analysis: ReceiptAnalysis;
    try {
      analysis = await analyzeReceiptWithAI({
        lovableApiKey,
        expectedValue,
        validValuesStr,
        receiptUrl: receiptFetchUrl,
      });
    } catch (aiError) {
      console.error("Image AI analysis error:", aiError);
      return await manualReview(
        supabase,
        orderId,
        "Análise automática indisponível. Aguarde aprovação manual.",
      );
    }

    console.log("Analysis result:", JSON.stringify(analysis));

    if (!analysis.is_valid_receipt) {
      return await manualReview(
        supabase,
        orderId,
        "A imagem enviada não parece ser um comprovante de pagamento válido. Envie uma foto ou screenshot do comprovante PIX.",
      );
    }

    if (analysis.is_agendamento) {
      return await rejectOrder(
        supabase,
        orderId,
        "O comprovante enviado é um agendamento de pagamento, e não um pagamento realizado. Por favor, efetue o pagamento PIX e envie novamente o comprovante da transferência concluída.",
      );
    }

    const valueFound = analysis.value_found;
    const isValidValue = valueFound !== null && VALID_VALUES.some((value) => Math.abs(value - valueFound) < 0.05);

    if (isValidValue) {
      return await approveOrder({
        supabase,
        supabaseUrl,
        supabaseKey,
        orderId,
        valueFound,
      });
    }

    return await manualReview(
      supabase,
      orderId,
      "Não foi possível confirmar o valor do pagamento automaticamente. Aguarde aprovação manual ou entre em contato pelo suporte.",
    );
  } catch (err) {
    console.error("Error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : "Internal server error" }, 500);
  }
});