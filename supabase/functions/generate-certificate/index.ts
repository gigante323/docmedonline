import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function formatCPF(cpf: string): string {
  const digits = cpf.replace(/\D/g, "");
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function calculateEndDate(startDate: string, days: number): string {
  const date = new Date(startDate + "T00:00:00");
  date.setDate(date.getDate() + days - 1);
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

// Generate a simple PDF as a binary buffer using raw PDF syntax
function generatePDF(order: Record<string, unknown>): Uint8Array {
  const nome = String(order.nome_completo || "");
  const cpf = formatCPF(String(order.cpf || ""));
  const dataNasc = formatDate(String(order.data_nascimento || ""));
  const dataInicio = formatDate(String(order.data_inicio || ""));
  const dataFim = calculateEndDate(String(order.data_inicio || ""), Number(order.dias_afastamento || 1));
  const horario = String(order.horario_chegada || "");
  const doenca = String(order.doenca || "");
  const tipoAtestado = String(order.tipo_atestado || "");
  const diasAfastamento = Number(order.dias_afastamento || 1);
  const unidade = String(order.unidade_nome || "");
  const endereco = `${order.rua}, ${order.numero}${order.complemento ? " - " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${order.cep}`;

  const now = new Date();
  const emissao = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;

  // Build PDF content
  const lines: string[] = [];
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 50;
  const contentWidth = pageWidth - 2 * margin;
  let yPos = pageHeight - margin;

  // Helper to add text
  const textCommands: string[] = [];

  function addText(text: string, x: number, y: number, size: number, font: string = "/F1") {
    // Encode special characters for PDF
    const encoded = text
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
    textCommands.push(`BT ${font} ${size} Tf ${x} ${y} Td (${encoded}) Tj ET`);
  }

  function addCenteredText(text: string, y: number, size: number, font: string = "/F1") {
    const charWidth = size * 0.5;
    const textWidth = text.length * charWidth;
    const x = (pageWidth - textWidth) / 2;
    addText(text, x, y, size, font);
  }

  function addLine(x1: number, y1: number, x2: number, y2: number) {
    textCommands.push(`${x1} ${y1} m ${x2} ${y2} l S`);
  }

  // Header
  yPos -= 20;
  addCenteredText("ATESTADO MEDICO", yPos, 18, "/F2");
  yPos -= 14;
  addCenteredText(tipoAtestado.toUpperCase(), yPos, 11, "/F1");

  // Separator line
  yPos -= 15;
  addLine(margin, yPos, pageWidth - margin, yPos);

  // Unidade
  yPos -= 25;
  addCenteredText(unidade, yPos, 11, "/F2");
  yPos -= 16;
  addCenteredText(`Emissao: ${emissao}`, yPos, 9, "/F1");

  // Separator
  yPos -= 15;
  addLine(margin, yPos, pageWidth - margin, yPos);

  // Patient info section
  yPos -= 25;
  addText("DADOS DO PACIENTE", margin, yPos, 12, "/F2");

  yPos -= 22;
  addText(`Nome: ${nome}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`CPF: ${cpf}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Data de Nascimento: ${dataNasc}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Endereco: ${endereco}`, margin, yPos, 10, "/F1");

  // Separator
  yPos -= 20;
  addLine(margin, yPos, pageWidth - margin, yPos);

  // Certificate details
  yPos -= 25;
  addText("INFORMACOES DO ATESTADO", margin, yPos, 12, "/F2");

  yPos -= 22;
  addText(`Tipo: ${tipoAtestado}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`CID / Diagnostico: ${doenca}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Data de Inicio: ${dataInicio}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Horario de Chegada: ${horario}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Dias de Afastamento: ${diasAfastamento} dia${diasAfastamento > 1 ? "s" : ""}`, margin, yPos, 10, "/F1");
  yPos -= 16;
  addText(`Periodo: ${dataInicio} a ${dataFim}`, margin, yPos, 10, "/F1");

  // Separator
  yPos -= 20;
  addLine(margin, yPos, pageWidth - margin, yPos);

  // Body text
  yPos -= 30;
  const bodyText = `Atesto para os devidos fins que o(a) paciente ${nome}, portador(a) do CPF ${cpf}, compareceu a esta unidade de saude no dia ${dataInicio} as ${horario}, apresentando quadro clinico compativel com ${doenca}, necessitando de afastamento de suas atividades por ${diasAfastamento} dia${diasAfastamento > 1 ? "s" : ""}, no periodo de ${dataInicio} a ${dataFim}.`;

  // Simple word wrap
  const maxChars = 80;
  const words = bodyText.split(" ");
  let currentLine = "";
  for (const word of words) {
    if ((currentLine + " " + word).length > maxChars && currentLine.length > 0) {
      addText(currentLine.trim(), margin, yPos, 10, "/F1");
      yPos -= 16;
      currentLine = word;
    } else {
      currentLine += " " + word;
    }
  }
  if (currentLine.trim()) {
    addText(currentLine.trim(), margin, yPos, 10, "/F1");
    yPos -= 16;
  }

  // Signature area
  yPos -= 40;
  addLine(pageWidth / 2 - 100, yPos, pageWidth / 2 + 100, yPos);
  yPos -= 16;
  addCenteredText("Assinatura e Carimbo do Medico", yPos, 9, "/F1");
  yPos -= 14;
  addCenteredText("CRM - Conselho Regional de Medicina", yPos, 8, "/F1");

  // Footer
  yPos = margin + 30;
  addCenteredText("Documento emitido digitalmente com validade em todo territorio nacional.", yPos, 8, "/F1");
  yPos -= 12;
  addCenteredText(`Unidade: ${unidade}`, yPos, 8, "/F1");

  // Build raw PDF
  const stream = textCommands.join("\n");
  const streamBytes = new TextEncoder().encode(stream);

  const objects: string[] = [];
  let objCount = 0;
  const offsets: number[] = [];

  function addObj(content: string): number {
    objCount++;
    objects.push(`${objCount} 0 obj\n${content}\nendobj`);
    return objCount;
  }

  // 1: Catalog
  addObj("<< /Type /Catalog /Pages 2 0 R >>");
  // 2: Pages
  addObj(`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`);
  // 3: Page
  addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 6 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> >>`);
  // 4: Font Helvetica
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  // 5: Font Helvetica-Bold
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  // 6: Content stream
  addObj(`<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream`);

  let pdf = "%PDF-1.4\n";
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + "\n";
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objCount + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new TextEncoder().encode(pdf);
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

    // Generate PDF
    const pdfBytes = generatePDF(order);

    // Upload to storage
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

    // Get public URL
    const { data: urlData } = supabase.storage
      .from("certificates")
      .getPublicUrl(fileName);

    // Update order with PDF URL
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
