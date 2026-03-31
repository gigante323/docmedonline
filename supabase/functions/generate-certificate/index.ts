import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";
import QRCode from "npm:qrcode@1.5.4";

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

const STORAGE_BASE = "https://qiojrnqmvutuwxlnjgje.supabase.co/storage/v1/object/public/certificates";
const VALIDATION_BASE = "https://docmedonline.lovable.app/validar";

function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

async function fetchImage(url: string): Promise<Uint8Array> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch image: ${url}`);
  return new Uint8Array(await resp.arrayBuffer());
}

function wrapText(text: string, font: any, fontSize: number, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";
  for (const word of words) {
    const test = currentLine ? `${currentLine} ${word}` : word;
    const width = font.widthOfTextAtSize(removeAccents(test), fontSize);
    if (width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

async function generateQRCodePng(data: string): Promise<Uint8Array> {
  const dataUrl: string = await QRCode.toDataURL(data, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 300,
    color: { dark: "#000000", light: "#ffffff" },
  });
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function generatePDF(order: Record<string, unknown>, orderId: string): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const validationUrl = `${VALIDATION_BASE}/${orderId}`;
  const [headerLogoBytes, footerLogoBytes, qrCodeBytes] = await Promise.all([
    fetchImage(`${STORAGE_BASE}/logo_header.png`),
    fetchImage(`${STORAGE_BASE}/logo_footer.png`),
    generateQRCodePng(validationUrl),
  ]);

  const headerLogo = await pdfDoc.embedPng(headerLogoBytes);
  const footerLogo = await pdfDoc.embedPng(footerLogoBytes);
  const qrCodeImage = await pdfDoc.embedPng(qrCodeBytes);

  // Extract order data
  const nome = String(order.nome_completo || "").toUpperCase();
  const cpf = formatCPF(String(order.cpf || ""));
  const dataNasc = formatDateBR(String(order.data_nascimento || ""));
  const dataInicio = formatDateBR(String(order.data_inicio || ""));
  const diasAfastamento = Number(order.dias_afastamento || 1);
  const doenca = String(order.doenca || "");
  const cid = cidMap[doenca] || "Z76.0";
  const endereco = removeAccents(
    `${order.rua}, ${order.numero}${order.complemento ? " " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${formatCEP(String(order.cep || ""))}`
  );

  const now = new Date();
  const emissaoDate = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const emissaoTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const emissao = `${emissaoDate} - ${emissaoTime}`;

  // Layout constants (matching Unimed reference exactly)
  const mL = 50; // margin left
  const mR = width - 50; // margin right
  const cW = mR - mL; // content width

  const black = rgb(0, 0, 0);
  const darkGray = rgb(0.2, 0.2, 0.2);
  const medGray = rgb(0.35, 0.35, 0.35);
  const labelGray = rgb(0.45, 0.45, 0.45);
  const lineGray = rgb(0.75, 0.75, 0.75);
  const green = rgb(0.24, 0.60, 0.34);
  const greenBg = rgb(0.94, 0.98, 0.95);
  const greenBorder = rgb(0.82, 0.92, 0.84);

  // =============================================
  // HEADER: Logo top-left
  // =============================================
  const headerDims = headerLogo.scale(1);
  const logoTargetH = 55;
  const logoScl = logoTargetH / headerDims.height;
  const logoW = headerDims.width * logoScl;
  page.drawImage(headerLogo, {
    x: mL,
    y: height - 40 - logoTargetH,
    width: logoW,
    height: logoTargetH,
  });

  // =============================================
  // TOP-RIGHT: QR Validation Box (matching reference)
  // Layout: Title on top, then QR left + numbered instructions right
  // =============================================
  const boxW = 210;
  const boxH = 170;
  const boxX = mR - boxW;
  const boxY = height - 30 - boxH;

  // Box background
  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: greenBg,
    borderColor: greenBorder,
    borderWidth: 1,
  });

  // Title text in the box
  let bY = boxY + boxH - 16;
  const boxTitle = [
    "Voce sabia que pode",
    "validar esse mesmo",
    "Atestado no seu celular?",
  ];
  for (const line of boxTitle) {
    page.drawText(line, {
      x: boxX + 12, y: bY, size: 8, font: helveticaBold, color: darkGray,
    });
    bY -= 11;
  }

  bY -= 6;

  // QR Code on the left side of the box
  const qrSize = 58;
  const qrX = boxX + 12;
  const qrY = bY - qrSize;
  page.drawImage(qrCodeImage, {
    x: qrX, y: qrY, width: qrSize, height: qrSize,
  });

  // Numbered instructions to the right of QR
  const instrX = qrX + qrSize + 10;
  let instrY = bY - 6;
  const circleR = 6;

  // Instruction items
  const instructions = [
    { num: "1", lines: ["Escaneie o QR Code ou", "acesse: docmedonline.lovable.app"] },
    { num: "2", lines: ["Se solicitado, clique em", "\"Validar Documento\""] },
    { num: "3", lines: ["Confira se as informacoes", "batem com o atestado"] },
  ];

  for (const instr of instructions) {
    // Green circle with number
    page.drawCircle({
      x: instrX + circleR,
      y: instrY - 1,
      size: circleR,
      color: green,
    });
    page.drawText(instr.num, {
      x: instrX + circleR - 2.5,
      y: instrY - 4.5,
      size: 7,
      font: helveticaBold,
      color: rgb(1, 1, 1),
    });

    // Text lines
    let lineY = instrY - 1;
    for (const line of instr.lines) {
      page.drawText(line, {
        x: instrX + circleR * 2 + 5,
        y: lineY,
        size: 6,
        font: helvetica,
        color: medGray,
      });
      lineY -= 8;
    }
    instrY -= 22;
  }

  // =============================================
  // PATIENT SECTION
  // =============================================
  let curY = height - 130;

  // "Paciente:" label
  page.drawText("Paciente:", {
    x: mL, y: curY, size: 10, font: helveticaBold, color: darkGray,
  });
  curY -= 22;

  // Patient name (large bold)
  page.drawText(removeAccents(nome), {
    x: mL, y: curY, size: 16, font: helveticaBold, color: black,
  });
  curY -= 24;

  // Three columns: CPF | Nascimento | Emissão
  const col1 = mL;
  const col2 = mL + 150;
  const col3 = mL + 290;

  // Labels
  page.drawText("CPF do Paciente:", {
    x: col1, y: curY, size: 8, font: helveticaBold, color: labelGray,
  });
  page.drawText("Nascimento:", {
    x: col2, y: curY, size: 8, font: helveticaBold, color: labelGray,
  });
  page.drawText(removeAccents("Emissao:"), {
    x: col3, y: curY, size: 8, font: helveticaBold, color: labelGray,
  });
  curY -= 14;

  // Values
  page.drawText(cpf, {
    x: col1, y: curY, size: 9, font: helvetica, color: darkGray,
  });
  page.drawText(dataNasc, {
    x: col2, y: curY, size: 9, font: helvetica, color: darkGray,
  });
  page.drawText(emissao, {
    x: col3, y: curY, size: 9, font: helvetica, color: darkGray,
  });
  curY -= 18;

  // Endereço label
  page.drawText(removeAccents("Endereco:"), {
    x: col1, y: curY, size: 8, font: helveticaBold, color: labelGray,
  });
  curY -= 14;

  // Endereço value
  const endLines = wrapText(endereco, helvetica, 9, cW);
  for (const line of endLines) {
    page.drawText(line, {
      x: col1, y: curY, size: 9, font: helvetica, color: darkGray,
    });
    curY -= 13;
  }
  curY -= 15;

  // =============================================
  // HORIZONTAL SEPARATOR (thick dark line like reference)
  // =============================================
  page.drawLine({
    start: { x: mL, y: curY },
    end: { x: mR, y: curY },
    thickness: 1.2,
    color: lineGray,
  });
  curY -= 50;

  // =============================================
  // TITLE: "Atestado Medico" (centered, large bold)
  // =============================================
  const title = removeAccents("Atestado Medico");
  const titleSize = 22;
  const titleW = helveticaBold.widthOfTextAtSize(title, titleSize);
  page.drawText(title, {
    x: (width - titleW) / 2,
    y: curY,
    size: titleSize,
    font: helveticaBold,
    color: black,
  });
  curY -= 40;

  // =============================================
  // CID (bold, left-aligned)
  // =============================================
  page.drawText(`CID: ${cid}`, {
    x: mL, y: curY, size: 12, font: helveticaBold, color: black,
  });
  curY -= 28;

  // =============================================
  // BODY TEXT
  // =============================================
  const bodyText = removeAccents(
    `Esteve sob cuidados profissionais no dia ${dataInicio} e Devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`
  );
  const bodyLines = wrapText(bodyText, helvetica, 10.5, cW);
  for (const line of bodyLines) {
    page.drawText(line, {
      x: mL, y: curY, size: 10.5, font: helvetica, color: darkGray,
    });
    curY -= 16;
  }

  // =============================================
  // FOOTER SECTION: Use the uploaded footer image
  // =============================================
  const footerDims = footerLogo.scale(1);
  const footerTargetW = cW * 0.95;
  const footerScl = footerTargetW / footerDims.width;
  const footerW = footerTargetW;
  const footerH = footerDims.height * footerScl;
  const footerX = mL + (cW - footerW) / 2;
  const footerY = 35;

  page.drawImage(footerLogo, {
    x: footerX,
    y: footerY,
    width: footerW,
    height: footerH,
  });

  return await pdfDoc.save();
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

    const pdfBytes = await generatePDF(order, orderId);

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
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
