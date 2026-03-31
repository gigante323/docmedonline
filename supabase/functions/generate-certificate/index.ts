import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function formatCPF(cpf: string): string {
  const digits = cpf.replace(/\D/g, "");
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatCEP(cep: string): string {
  const digits = cep.replace(/\D/g, "");
  if (digits.length === 8) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return cep;
}

const cidMap: Record<string, string> = {
  "Gripe": "J11", "Infecção Viral(Virose)": "B34.9", "Dengue": "A90",
  "Lombalgia(Dor Lombar)": "M54.5", "COVID-19": "U07.1", "Hipertensão": "I10",
  "Diabetes": "E14", "Infecção urinária": "N39.0", "Sinusite": "J32.9",
  "Bronquite": "J40", "Asma": "J45.9", "Amigdalite": "J03.9",
  "Gastrite": "K29.7", "Enxaqueca": "G43.9", "Alergia respiratória": "J30.4",
  "Conjuntivite": "H10.9", "Otite": "H66.9", "Hepatite A": "B15.9",
  "Cistite": "N30.9", "Zika vírus": "A92.5", "Chikungunya": "A92.0",
  "Diarreia infecciosa": "A09", "Aptidão para Piscina": "Z02.8",
};

const TEMPLATE_URL = "https://qiojrnqmvutuwxlnjgje.supabase.co/storage/v1/object/public/certificates/template_atestado.jpg";

function esc(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/ã/g, "\\343").replace(/Ã/g, "\\303")
    .replace(/á/g, "\\341").replace(/Á/g, "\\301")
    .replace(/à/g, "\\340").replace(/À/g, "\\300")
    .replace(/â/g, "\\342").replace(/Â/g, "\\302")
    .replace(/é/g, "\\351").replace(/É/g, "\\311")
    .replace(/ê/g, "\\352").replace(/Ê/g, "\\312")
    .replace(/í/g, "\\355").replace(/Í/g, "\\315")
    .replace(/ó/g, "\\363").replace(/Ó/g, "\\323")
    .replace(/ô/g, "\\364").replace(/Ô/g, "\\324")
    .replace(/õ/g, "\\365").replace(/Õ/g, "\\325")
    .replace(/ú/g, "\\372").replace(/Ú/g, "\\332")
    .replace(/ç/g, "\\347").replace(/Ç/g, "\\307")
    .replace(/ü/g, "\\374").replace(/Ü/g, "\\334");
}

function generatePDF(order: Record<string, unknown>, templateBytes: Uint8Array): Uint8Array {
  const nome = String(order.nome_completo || "").toUpperCase();
  const cpf = formatCPF(String(order.cpf || ""));
  const dataNasc = formatDateBR(String(order.data_nascimento || ""));
  const dataInicio = formatDateBR(String(order.data_inicio || ""));
  const diasAfastamento = Number(order.dias_afastamento || 1);
  const doenca = String(order.doenca || "");
  const cid = cidMap[doenca] || "Z76.0";
  const enderecoPaciente = `${order.rua}, ${order.numero}${order.complemento ? " - " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${formatCEP(String(order.cep || ""))}`;

  const now = new Date();
  const emissaoDate = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const emissaoTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const emissao = `${emissaoDate} - ${emissaoTime}`;

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const imgW = 1190;
  const imgH = 1684;

  // All text overlay commands
  const cmds: string[] = [];

  // Draw template image as full-page background
  cmds.push(`q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im1 Do Q`);

  // Helper: white rectangle to cover template data, then overlay new text
  function whiteRect(x: number, y: number, w: number, h: number) {
    cmds.push(`1 1 1 rg ${x} ${y} ${w} ${h} re f`);
  }

  function addText(text: string, x: number, y: number, size: number, font = "/F1") {
    cmds.push(`BT ${font} ${size} Tf ${x} ${y} Td (${esc(text)}) Tj ET`);
  }

  // ---- Cover and replace: Patient Name ----
  whiteRect(48, 596, 280, 20);
  addText(nome, 50, 600, 12, "/F2");

  // ---- Cover and replace: CPF ----
  whiteRect(48, 568, 140, 16);
  addText(cpf, 50, 571, 9, "/F1");

  // ---- Cover and replace: Nascimento ----
  whiteRect(208, 568, 100, 16);
  addText(dataNasc, 210, 571, 9, "/F1");

  // ---- Cover and replace: Emissão ----
  whiteRect(345, 568, 200, 16);
  addText(emissao, 347, 571, 9, "/F1");

  // ---- Cover and replace: Endereço ----
  whiteRect(48, 540, 400, 18);
  addText(enderecoPaciente, 107, 544, 8.5, "/F1");

  // ---- Cover and replace: CID ----
  whiteRect(80, 408, 100, 18);
  addText(`CID: ${cid}`, 50, 411, 11, "/F2");

  // ---- Cover and replace: Body text ----
  whiteRect(48, 350, 500, 50);
  const bodyText = `Esteve sob cuidados profissionais no dia ${dataInicio} e devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`;

  // Word wrap
  const maxChars = 90;
  const words = bodyText.split(" ");
  let currentLine = "";
  let bodyY = 385;
  for (const word of words) {
    const test = currentLine ? currentLine + " " + word : word;
    if (test.length > maxChars && currentLine.length > 0) {
      addText(currentLine, 50, bodyY, 9.5, "/F1");
      bodyY -= 14;
      currentLine = word;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) {
    addText(currentLine, 50, bodyY, 9.5, "/F1");
  }

  // Build PDF
  const stream = cmds.join("\n");
  const streamBytes = new TextEncoder().encode(stream);

  // PDF structure with image XObject
  const parts: Uint8Array[] = [];
  let currentOffset = 0;
  const offsets: number[] = [];

  function pushBytes(data: Uint8Array) {
    parts.push(data);
    currentOffset += data.length;
  }
  function pushStr(str: string) {
    pushBytes(new TextEncoder().encode(str));
  }

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // Obj 1: Catalog
  offsets.push(currentOffset);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  offsets.push(currentOffset);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Obj 3: Page
  offsets.push(currentOffset);
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 7 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Im1 6 0 R >> >> >>\nendobj\n`);

  // Obj 4: Helvetica
  offsets.push(currentOffset);
  pushStr("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n");

  // Obj 5: Helvetica-Bold
  offsets.push(currentOffset);
  pushStr("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");

  // Obj 6: Image XObject (template background)
  offsets.push(currentOffset);
  pushStr(`6 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${templateBytes.length} >>\nstream\n`);
  pushBytes(templateBytes);
  pushStr("\nendstream\nendobj\n");

  // Obj 7: Content stream (text overlays)
  offsets.push(currentOffset);
  pushStr(`7 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
  pushBytes(streamBytes);
  pushStr("\nendstream\nendobj\n");

  // Cross-reference table
  const xrefOffset = currentOffset;
  const objCount = 7;
  pushStr(`xref\n0 ${objCount + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) {
    pushStr(`${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  // Combine
  const totalLen = parts.reduce((s, p) => s + p.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of parts) {
    result.set(part, pos);
    pos += part.length;
  }
  return result;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { orderId } = await req.json();

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: "orderId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch order
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: "Order not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch template image
    const templateResp = await fetch(TEMPLATE_URL);
    if (!templateResp.ok) {
      throw new Error("Failed to fetch template image");
    }
    const templateBytes = new Uint8Array(await templateResp.arrayBuffer());

    // Generate PDF
    const pdfBytes = generatePDF(order, templateBytes);

    // Upload
    const fileName = `atestado_${orderId}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("certificates")
      .upload(fileName, pdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return new Response(
        JSON.stringify({ error: "Failed to upload PDF" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: urlData } = supabase.storage
      .from("certificates")
      .getPublicUrl(fileName);

    await supabase
      .from("orders")
      .update({ pdf_url: urlData.publicUrl, status: "completed" })
      .eq("id", orderId);

    return new Response(
      JSON.stringify({ pdfUrl: urlData.publicUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
