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
  if (digits.length === 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  return cep;
}

// CID map for common diseases
const cidMap: Record<string, string> = {
  "Gripe": "J11",
  "Infecção Viral(Virose)": "B34.9",
  "Dengue": "A90",
  "Lombalgia(Dor Lombar)": "M54.5",
  "COVID-19": "U07.1",
  "Hipertensão": "I10",
  "Diabetes": "E14",
  "Infecção urinária": "N39.0",
  "Sinusite": "J32.9",
  "Bronquite": "J40",
  "Asma": "J45.9",
  "Amigdalite": "J03.9",
  "Gastrite": "K29.7",
  "Enxaqueca": "G43.9",
  "Alergia respiratória": "J30.4",
  "Conjuntivite": "H10.9",
  "Otite": "H66.9",
  "Hepatite A": "B15.9",
  "Cistite": "N30.9",
  "Zika vírus": "A92.5",
  "Chikungunya": "A92.0",
  "Diarreia infecciosa": "A09",
  "Aptidão para Piscina": "Z02.8",
};

function generatePDF(order: Record<string, unknown>): Uint8Array {
  const nome = String(order.nome_completo || "").toUpperCase();
  const cpf = formatCPF(String(order.cpf || ""));
  const dataNasc = formatDateBR(String(order.data_nascimento || ""));
  const dataInicio = formatDateBR(String(order.data_inicio || ""));
  const diasAfastamento = Number(order.dias_afastamento || 1);
  const doenca = String(order.doenca || "");
  const cid = cidMap[doenca] || "Z76.0";
  const unidade = String(order.unidade_nome || "");
  const enderecoPaciente = `${order.rua}, ${order.numero}${order.complemento ? " - " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${formatCEP(String(order.cep || ""))}`;

  const now = new Date();
  const emissaoDate = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const emissaoTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const emissao = `${emissaoDate} - ${emissaoTime}`;

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 50;

  const textCommands: string[] = [];

  function esc(text: string): string {
    return text
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      // Handle accented chars - PDF Type1 fonts use WinAnsiEncoding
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
      .replace(/ç/g, "\\347").replace(/Ç/g, "\\307");
  }

  function addText(text: string, x: number, y: number, size: number, font = "/F1") {
    textCommands.push(`BT ${font} ${size} Tf ${x} ${y} Td (${esc(text)}) Tj ET`);
  }

  function addCenteredText(text: string, y: number, size: number, font = "/F1") {
    const charWidth = font === "/F2" ? size * 0.52 : size * 0.48;
    const textWidth = text.length * charWidth;
    const x = (pageWidth - textWidth) / 2;
    addText(text, x, y, size, font);
  }

  function addLine(x1: number, y1: number, x2: number, y2: number, width = 0.5) {
    textCommands.push(`${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  }

  function addRect(x: number, y: number, w: number, h: number, r: number, g: number, b: number) {
    textCommands.push(`${r} ${g} ${b} rg ${x} ${y} ${w} ${h} re f`);
  }

  function addColorText(text: string, x: number, y: number, size: number, font: string, r: number, g: number, b: number) {
    textCommands.push(`BT ${r} ${g} ${b} rg ${font} ${size} Tf ${x} ${y} Td (${esc(text)}) Tj 0 0 0 rg ET`);
  }

  // Word wrap helper
  function wrapText(text: string, maxWidth: number, fontSize: number, font = "/F1"): string[] {
    const charWidth = font === "/F2" ? fontSize * 0.52 : fontSize * 0.48;
    const maxChars = Math.floor(maxWidth / charWidth);
    const words = text.split(" ");
    const lines: string[] = [];
    let currentLine = "";
    for (const word of words) {
      const test = currentLine ? currentLine + " " + word : word;
      if (test.length > maxChars && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  let y = pageHeight - margin;

  // ============ HEADER AREA ============
  
  // Top-left: Logo area text
  y -= 5;
  addColorText("MEDICINA ONLINE BRASIL", margin, y, 9, "/F2", 0.16, 0.44, 0.65);
  y -= 14;
  addColorText("TELEMEDICINA", margin, y, 14, "/F2", 0.16, 0.44, 0.65);
  y -= 11;
  addColorText("INTERACAO DIAGNOSTICA ONLINE", margin, y, 5.5, "/F1", 0.4, 0.4, 0.4);

  // Top-right: Green validation box
  const boxW = 175;
  const boxH = 90;
  const boxX = pageWidth - margin - boxW;
  const boxY = pageHeight - margin - boxH;
  addRect(boxX, boxY, boxW, boxH, 0.9, 0.96, 0.9);
  // Green border
  textCommands.push(`0.2 0.65 0.33 RG 1 w ${boxX} ${boxY} ${boxW} ${boxH} re S`);
  
  addColorText("Voce sabia que pode", boxX + 10, boxY + boxH - 14, 7, "/F2", 0.2, 0.2, 0.2);
  addColorText("validar esse mesmo", boxX + 10, boxY + boxH - 24, 7, "/F2", 0.2, 0.2, 0.2);
  addColorText("Atestado no seu celular?", boxX + 10, boxY + boxH - 34, 7, "/F2", 0.2, 0.2, 0.2);

  // QR placeholder box
  const qrSize = 45;
  const qrX = boxX + boxW - qrSize - 8;
  const qrY = boxY + boxH - qrSize - 8;
  textCommands.push(`0 0 0 RG 0.5 w ${qrX} ${qrY} ${qrSize} ${qrSize} re S`);
  addText("QR", qrX + 15, qrY + 20, 8, "/F2");

  addColorText("Escanee o QR Code ou", boxX + 8, boxY + 30, 5.5, "/F1", 0.25, 0.6, 0.35);
  addColorText("acesse: valida.unimed.online", boxX + 8, boxY + 23, 5.5, "/F2", 0.25, 0.6, 0.35);
  addColorText("Se solicitado, clique em", boxX + 8, boxY + 15, 5.5, "/F1", 0.25, 0.6, 0.35);
  addColorText("'Validar Documento'", boxX + 8, boxY + 8, 5.5, "/F2", 0.25, 0.6, 0.35);

  // ============ PATIENT INFO ============
  y = boxY - 20;

  addText("Paciente:", margin, y, 9, "/F1");
  y -= 16;
  addText(nome, margin, y, 13, "/F2");

  y -= 22;
  // Three columns: CPF | Nascimento | Emissão
  const col1 = margin;
  const col2 = margin + 160;
  const col3 = margin + 310;

  addText("CPF do Paciente:", col1, y, 8, "/F2");
  addText("Nascimento:", col2, y, 8, "/F2");
  addText("Emissao:", col3, y, 8, "/F2");
  y -= 14;
  addText(cpf, col1, y, 9, "/F1");
  addText(dataNasc, col2, y, 9, "/F1");
  addText(emissao, col3, y, 9, "/F1");

  y -= 18;
  addText("Endereco:", margin, y, 8, "/F2");
  y -= 14;
  // Wrap address if needed
  const addrLines = wrapText(enderecoPaciente, pageWidth - 2 * margin, 9);
  for (const line of addrLines) {
    addText(line, margin, y, 9, "/F1");
    y -= 13;
  }

  // ============ SEPARATOR ============
  y -= 10;
  addLine(margin, y, pageWidth - margin, y, 0.3);

  // ============ TITLE ============
  y -= 45;
  addCenteredText("Atestado Medico", y, 20, "/F3"); // Italic

  // ============ CID ============
  y -= 40;
  addText(`CID: ${cid}`, margin, y, 11, "/F2");

  // ============ BODY TEXT ============
  y -= 28;
  const bodyText = `Esteve sob cuidados profissionais no dia ${dataInicio} e devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`;

  const bodyLines = wrapText(bodyText, pageWidth - 2 * margin, 10);
  for (const line of bodyLines) {
    addText(line, margin, y, 10, "/F1");
    y -= 16;
  }

  // ============ FOOTER ============
  const footerY = 120;

  // Separator line above footer
  addLine(margin, footerY + 40, pageWidth - margin, footerY + 40, 0.3);

  // ICP text
  addColorText("ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRAO", margin + 60, footerY + 25, 6, "/F1", 0.4, 0.4, 0.4);
  addColorText("ICP-BRASIL AMPARADO PELA MEDIDA PROVISORIA 2200-2/2001", margin + 85, footerY + 17, 6, "/F1", 0.4, 0.4, 0.4);

  // Doctor info
  addCenteredText("Dr(a). CIBELE NAVARRO DE SOUZA  |  CRM 60647  SP", footerY, 9, "/F2");
  addCenteredText("Rua Parana, 191 - Vila Matias - Santos/SP, CEP: 11.075-300", footerY - 13, 7.5, "/F1");
  addCenteredText("Telefone: (13) 3202-8900", footerY - 24, 7.5, "/F1");

  // Disclaimer
  addColorText("A exibicao do CID no atestado medico foi solicitada pelo paciente (ou representante legal), conforme Art. 5 CFM 1658/02.", margin, footerY - 42, 5.5, "/F1", 0.5, 0.5, 0.5);

  // ============ BUILD PDF ============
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
  addObj("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  // 3: Page
  addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 7 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> >>`);
  // 4: Font Helvetica
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  // 5: Font Helvetica-Bold
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  // 6: Font Helvetica-Oblique (for italic title)
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>");
  // 7: Content stream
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

    const pdfBytes = generatePDF(order);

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
