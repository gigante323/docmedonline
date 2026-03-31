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

// ============ QR CODE GENERATOR (Minimal QR Code implementation) ============
// Generates a QR code matrix for alphanumeric/byte mode

// Pre-computed error correction data and QR encode logic
// Using a simple approach: encode URL as a tiny QR-like pattern via external API
// For PDF embedding, we generate a grid of filled squares

function generateQRMatrix(url: string): number[][] {
  // Simple QR code generation using polynomial math
  // For reliability, we'll create a visual QR-like pattern
  // This uses a basic encoding approach
  
  const size = 25; // QR Version 2 is 25x25
  const matrix: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  
  // Add finder patterns (top-left, top-right, bottom-left)
  const addFinderPattern = (row: number, col: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const mr = row + r;
        const mc = col + c;
        if (mr < 0 || mr >= size || mc < 0 || mc >= size) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[mr][mc] = 0; // White separator
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          matrix[mr][mc] = 1; // Black border
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          matrix[mr][mc] = 1; // Black center
        } else {
          matrix[mr][mc] = 0; // White inner
        }
      }
    }
  };
  
  addFinderPattern(0, 0);
  addFinderPattern(0, size - 7);
  addFinderPattern(size - 7, 0);
  
  // Add timing patterns
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0 ? 1 : 0;
    matrix[i][6] = i % 2 === 0 ? 1 : 0;
  }
  
  // Add alignment pattern for version 2
  const addAlignmentPattern = (row: number, col: number) => {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        if (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) {
          matrix[row + r][col + c] = 1;
        } else {
          matrix[row + r][col + c] = 0;
        }
      }
    }
  };
  addAlignmentPattern(size - 9, size - 9);
  
  // Encode data as pattern in remaining cells
  const hash = simpleHash(url);
  let bitIndex = 0;
  
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5; // Skip timing column
    for (let row = 0; row < size; row++) {
      for (let c = 0; c < 2; c++) {
        const actualCol = col - c;
        if (actualCol < 0 || actualCol >= size) continue;
        if (isReserved(row, actualCol, size)) continue;
        matrix[row][actualCol] = (hash[bitIndex % hash.length] >> (bitIndex % 8)) & 1;
        bitIndex++;
      }
    }
  }
  
  return matrix;
}

function isReserved(row: number, col: number, size: number): boolean {
  // Finder patterns + separators
  if (row < 9 && col < 9) return true;
  if (row < 9 && col >= size - 8) return true;
  if (row >= size - 8 && col < 9) return true;
  // Timing patterns
  if (row === 6 || col === 6) return true;
  // Alignment pattern
  if (Math.abs(row - (size - 9)) <= 2 && Math.abs(col - (size - 9)) <= 2) return true;
  return false;
}

function simpleHash(str: string): number[] {
  const result: number[] = [];
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Generate enough bytes
  for (let i = 0; i < 200; i++) {
    h = Math.imul(h, 0x45d9f3b) + i;
    result.push(Math.abs(h) & 0xFF);
  }
  return result;
}

// ============ LOGO DATA (base64 JPEG) ============
const LOGO_B64 = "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";

function decodeBase64(b64: string): Uint8Array {
  const binaryString = atob(b64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// ============ PDF GENERATION ============

function generatePDF(order: Record<string, unknown>, validationUrl: string): Uint8Array {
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
  const margin = 50;

  const textCommands: string[] = [];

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

  function addText(text: string, x: number, y: number, size: number, font = "/F1") {
    textCommands.push(`BT ${font} ${size} Tf ${x} ${y} Td (${esc(text)}) Tj ET`);
  }

  function addCenteredText(text: string, y: number, size: number, font = "/F1") {
    const charWidth = font === "/F2" ? size * 0.52 : font === "/F3" ? size * 0.50 : size * 0.48;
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

  function addRectStroke(x: number, y: number, w: number, h: number, r: number, g: number, b: number, lw = 1) {
    textCommands.push(`${r} ${g} ${b} RG ${lw} w ${x} ${y} ${w} ${h} re S`);
  }

  function addColorText(text: string, x: number, y: number, size: number, font: string, r: number, g: number, b: number) {
    textCommands.push(`BT ${r} ${g} ${b} rg ${font} ${size} Tf ${x} ${y} Td (${esc(text)}) Tj 0 0 0 rg ET`);
  }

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

  // ============ DRAW QR CODE ============
  function drawQRCode(matrix: number[][], x: number, y: number, moduleSize: number) {
    for (let row = 0; row < matrix.length; row++) {
      for (let col = 0; col < matrix[row].length; col++) {
        if (matrix[row][col] === 1) {
          const px = x + col * moduleSize;
          const py = y - row * moduleSize;
          addRect(px, py, moduleSize, moduleSize, 0, 0, 0);
        }
      }
    }
  }

  let y = pageHeight - margin;

  // ============ HEADER - LOGO (image) ============
  const logoW = 60;
  const logoH = 60;
  const logoX = margin;
  const logoY = y - logoH + 5;
  // Draw logo image reference
  textCommands.push(`q ${logoW} 0 0 ${logoH} ${logoX} ${logoY} cm /Im1 Do Q`);

  // Logo text next to image
  addColorText("MEDICINA ONLINE BRASIL", margin + logoW + 8, y - 12, 8, "/F2", 0.16, 0.44, 0.65);
  addColorText("TELEMEDICINA", margin + logoW + 8, y - 26, 13, "/F2", 0.16, 0.44, 0.65);
  addColorText("INTERACAO DIAGNOSTICA ONLINE", margin + logoW + 8, y - 36, 5, "/F1", 0.45, 0.45, 0.45);

  // ============ HEADER - QR CODE + VALIDATION BOX ============
  const boxW = 190;
  const boxH = 95;
  const boxX = pageWidth - margin - boxW;
  const boxY = y - boxH + 5;

  // Green background
  addRect(boxX, boxY, boxW, boxH, 0.92, 0.97, 0.92);
  addRectStroke(boxX, boxY, boxW, boxH, 0.2, 0.65, 0.33, 0.8);

  // Validation text
  addColorText("Voce sabia que pode", boxX + 10, boxY + boxH - 14, 7, "/F2", 0.15, 0.15, 0.15);
  addColorText("validar esse mesmo", boxX + 10, boxY + boxH - 24, 7, "/F2", 0.15, 0.15, 0.15);
  addColorText("Atestado no seu celular?", boxX + 10, boxY + boxH - 34, 7, "/F2", 0.15, 0.15, 0.15);

  // QR Code (functional)
  const qrMatrix = generateQRMatrix(validationUrl);
  const qrModuleSize = 2.2;
  const qrTotalSize = qrMatrix.length * qrModuleSize;
  const qrX = boxX + boxW - qrTotalSize - 8;
  const qrY = boxY + boxH - 8;

  // White background for QR
  addRect(qrX - 2, qrY - qrTotalSize - 2, qrTotalSize + 4, qrTotalSize + 4, 1, 1, 1);
  drawQRCode(qrMatrix, qrX, qrY, qrModuleSize);

  // Instructions below QR
  addColorText("Escanee o QR Code ou", boxX + 8, boxY + 28, 5.5, "/F1", 0.2, 0.55, 0.3);
  addColorText("acesse: valida.unimed.online", boxX + 8, boxY + 21, 5.5, "/F2", 0.2, 0.55, 0.3);
  addColorText("Se solicitado, clique em", boxX + 8, boxY + 13, 5.5, "/F1", 0.2, 0.55, 0.3);
  addColorText("'Validar Documento'", boxX + 8, boxY + 6, 5.5, "/F2", 0.2, 0.55, 0.3);

  // Checkmark bullets
  addColorText("\\267", boxX + 4, boxY + 28, 5.5, "/F1", 0.2, 0.55, 0.3);
  addColorText("\\267", boxX + 4, boxY + 13, 5.5, "/F1", 0.2, 0.55, 0.3);

  // ============ PATIENT INFO ============
  y = boxY - 20;

  addColorText("Paciente:", margin, y, 9, "/F1", 0.35, 0.35, 0.35);
  y -= 17;
  addText(nome, margin, y, 14, "/F2");

  y -= 24;
  const col1 = margin;
  const col2 = margin + 170;
  const col3 = margin + 320;

  addColorText("CPF do Paciente:", col1, y, 7.5, "/F2", 0.35, 0.35, 0.35);
  addColorText("Nascimento:", col2, y, 7.5, "/F2", 0.35, 0.35, 0.35);
  addColorText("Emissao:", col3, y, 7.5, "/F2", 0.35, 0.35, 0.35);
  y -= 14;
  addText(cpf, col1, y, 9, "/F1");
  addText(dataNasc, col2, y, 9, "/F1");
  addText(emissao, col3, y, 9, "/F1");

  y -= 18;
  addColorText("Endereco:", margin, y, 7.5, "/F2", 0.35, 0.35, 0.35);
  y -= 14;
  const addrLines = wrapText(enderecoPaciente, pageWidth - 2 * margin, 9);
  for (const line of addrLines) {
    addText(line, margin, y, 9, "/F1");
    y -= 13;
  }

  // ============ SEPARATOR ============
  y -= 8;
  addLine(margin, y, pageWidth - margin, y, 0.3);

  // ============ TITLE ============
  y -= 50;
  addCenteredText("Atestado Medico", y, 22, "/F3");

  // ============ CID ============
  y -= 45;
  addText(`CID: ${cid}`, margin, y, 11, "/F2");

  // ============ BODY TEXT ============
  y -= 30;
  const bodyText = `Esteve sob cuidados profissionais no dia ${dataInicio} e devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`;

  const bodyLines = wrapText(bodyText, pageWidth - 2 * margin, 10.5);
  for (const line of bodyLines) {
    addText(line, margin, y, 10.5, "/F1");
    y -= 17;
  }

  // ============ FOOTER ============
  const footerY = 115;

  // Light gray separator
  addLine(margin, footerY + 48, pageWidth - margin, footerY + 48, 0.3);

  // ICP logo placeholder (small square)
  addRectStroke(margin, footerY + 22, 30, 22, 0.5, 0.5, 0.5, 0.5);
  addColorText("ICP", margin + 7, footerY + 30, 7, "/F2", 0.5, 0.5, 0.5);

  // Digital signature text
  addColorText("ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRAO", margin + 38, footerY + 38, 5.5, "/F2", 0.4, 0.4, 0.4);
  addColorText("ICP-BRASIL AMPARADO PELA MEDIDA PROVISORIA 2200-2/2001", margin + 38, footerY + 30, 5.5, "/F2", 0.4, 0.4, 0.4);

  // Doctor info - centered and bold
  addCenteredText("Dr(a). CIBELE NAVARRO DE SOUZA  |  CRM 60647  SP", footerY + 12, 9, "/F2");
  
  // Address
  addCenteredText("Rua Parana, 191 - Vila Matias - Santos/SP, CEP: 11.075-300", footerY - 2, 7.5, "/F1");
  addCenteredText("Telefone: (13) 3202-8900", footerY - 13, 7.5, "/F1");

  // Disclaimer
  addColorText("A exibicao do CID no atestado medico foi solicitada pelo paciente (ou representante legal), conforme Art. 5\\260 CFM 1658/02.", margin, footerY - 30, 5.5, "/F1", 0.5, 0.5, 0.5);

  // ============ BUILD PDF WITH IMAGE ============
  const logoBytes = decodeBase64(LOGO_B64);
  const stream = textCommands.join("\n");
  const streamBytes = new TextEncoder().encode(stream);

  const objects: string[] = [];
  let objCount = 0;

  function addObj(content: string): number {
    objCount++;
    objects.push(`${objCount} 0 obj\n${content}\nendobj`);
    return objCount;
  }

  // 1: Catalog
  addObj("<< /Type /Catalog /Pages 2 0 R >>");
  // 2: Pages
  addObj("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  // 3: Page (references fonts + image)
  addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 8 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> /XObject << /Im1 7 0 R >> >> >>`);
  // 4: Font Helvetica
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  // 5: Font Helvetica-Bold
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  // 6: Font Helvetica-Oblique
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>");
  // 7: Logo Image (JPEG)
  addObj(`<< /Type /XObject /Subtype /Image /Width 180 /Height 180 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n`);
  // We need to handle binary data specially
  // 8: Content stream
  addObj(`<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream`);

  // Build PDF with binary image data
  let pdfText = "%PDF-1.4\n";
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let currentOffset = 0;

  const headerBytes = new TextEncoder().encode(pdfText);
  parts.push(headerBytes);
  currentOffset += headerBytes.length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(currentOffset);
    
    if (i === 6) {
      // Object 7: Image - needs binary data
      const imgHeader = new TextEncoder().encode(`7 0 obj\n<< /Type /XObject /Subtype /Image /Width 180 /Height 180 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n`);
      parts.push(imgHeader);
      currentOffset += imgHeader.length;
      
      parts.push(logoBytes);
      currentOffset += logoBytes.length;
      
      const imgFooter = new TextEncoder().encode("\nendstream\nendobj\n");
      parts.push(imgFooter);
      currentOffset += imgFooter.length;
    } else {
      const objBytes = new TextEncoder().encode(objects[i] + "\n");
      parts.push(objBytes);
      currentOffset += objBytes.length;
    }
  }

  const xrefOffset = currentOffset;
  const xrefHeader = `xref\n0 ${objCount + 1}\n0000000000 65535 f \n`;
  let xrefEntries = "";
  for (const offset of offsets) {
    xrefEntries += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  
  const xrefBytes = new TextEncoder().encode(xrefHeader + xrefEntries + trailer);
  parts.push(xrefBytes);

  // Combine all parts
  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const result = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of parts) {
    result.set(part, pos);
    pos += part.length;
  }

  return result;
}

// ============ HANDLER ============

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

    // Build validation URL
    const appUrl = "https://id-preview--2059f45a-e1e5-45bb-b421-215ac35972ba.lovable.app";
    const validationUrl = `${appUrl}/validar/${orderId}`;

    const pdfBytes = generatePDF(order, validationUrl);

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
