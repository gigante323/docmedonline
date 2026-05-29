// Public edge function that proxies safe, scoped reads/writes on `orders`
// using the service role key. Replaces direct anon table access.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const maskCpf = (cpf: string | null) => {
  if (!cpf) return null;
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return null;
  return `${d.slice(0, 3)}.***.**${d.slice(7, 9)}-${d.slice(9)}`;
};

const maskEmail = (email: string | null) => {
  if (!email) return null;
  const [local, domain] = email.split("@");
  if (!local || !domain) return null;
  const head = local.slice(0, 1);
  return `${head}•••@${domain}`;
};

const VALIDATION_FIELDS =
  "id, nome_completo, cpf, data_nascimento, data_inicio, dias_afastamento, doenca, tipo_atestado, unidade_nome, unidade_endereco, cidade, estado, created_at, status, source";

const sanitizeValidation = (row: any) => ({
  ...row,
  cpf: maskCpf(row.cpf),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const action = body?.action as string;

  try {
    if (action === "get-status") {
      const orderId = body?.orderId;
      if (!orderId || !UUID_RE.test(orderId)) {
        return json(400, { error: "Invalid orderId" });
      }
      const { data, error } = await supabase
        .from("orders")
        .select("status, pdf_url, email, source")
        .eq("id", orderId)
        .maybeSingle();
      if (error) return json(500, { error: error.message });
      if (!data) return json(404, { error: "Not found" });
      return json(200, {
        status: data.status,
        pdf_url: data.pdf_url,
        email: maskEmail(data.email),
        source: data.source,
      });
    }

    if (action === "validate-by-id") {
      const orderId = body?.orderId;
      if (!orderId || !UUID_RE.test(orderId)) {
        return json(400, { error: "Invalid orderId" });
      }
      const { data, error } = await supabase
        .from("orders")
        .select(VALIDATION_FIELDS)
        .eq("id", orderId)
        .maybeSingle();
      if (error) return json(500, { error: error.message });
      if (!data) return json(404, { error: "Not found" });
      return json(200, { order: sanitizeValidation(data) });
    }

    if (action === "validate-by-cpf") {
      const cpf = (body?.cpf || "").toString();
      const digits = cpf.replace(/\D/g, "");
      if (digits.length !== 11) {
        return json(400, { error: "Invalid CPF" });
      }
      const formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
      const { data, error } = await supabase
        .from("orders")
        .select(VALIDATION_FIELDS)
        .or(`cpf.eq.${digits},cpf.eq.${formatted}`)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) return json(500, { error: error.message });
      if (!data || data.length === 0) return json(404, { error: "Not found" });
      return json(200, { order: sanitizeValidation(data[0]) });
    }

    if (action === "validate-by-id-and-cpf") {
      const orderId = body?.orderId;
      const cpf = (body?.cpf || "").toString();
      const digits = cpf.replace(/\D/g, "");
      if (!orderId || !UUID_RE.test(orderId)) {
        return json(400, { error: "Invalid orderId" });
      }
      if (digits.length !== 11) {
        return json(400, { error: "Invalid CPF" });
      }
      const formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
      const { data, error } = await supabase
        .from("orders")
        .select(VALIDATION_FIELDS)
        .eq("id", orderId)
        .maybeSingle();
      if (error) return json(500, { error: error.message });
      if (!data) return json(404, { error: "Not found" });
      const storedDigits = (data.cpf || "").replace(/\D/g, "");
      if (storedDigits !== digits && data.cpf !== formatted) {
        return json(403, { error: "CPF does not match this document" });
      }
      return json(200, { order: sanitizeValidation(data) });
    }

    if (action === "submit-receipt") {
      const orderId = body?.orderId;
      const receiptUrl = body?.receiptUrl;
      if (!orderId || !UUID_RE.test(orderId)) {
        return json(400, { error: "Invalid orderId" });
      }
      // Accept either a full http(s) URL (legacy) or a storage object key
      // (e.g. "comprovante_<orderId>.jpg") for the private receipts bucket.
      if (
        typeof receiptUrl !== "string" ||
        receiptUrl.length === 0 ||
        receiptUrl.length > 2048 ||
        /[\r\n\t]/.test(receiptUrl) ||
        receiptUrl.includes("..")
      ) {
        return json(400, { error: "Invalid receiptUrl" });
      }
      const isHttp = /^https?:\/\//.test(receiptUrl);
      const isSafeKey = /^[A-Za-z0-9._\-\/]+$/.test(receiptUrl);
      if (!isHttp && !isSafeKey) {
        return json(400, { error: "Invalid receiptUrl" });
      }
      const { error } = await supabase
        .from("orders")
        .update({ receipt_url: receiptUrl })
        .eq("id", orderId);
      if (error) return json(500, { error: error.message });
      return json(200, { ok: true });
    }

    return json(400, { error: "Unknown action" });
  } catch (err) {
    return json(500, { error: (err as Error).message });
  }
});
