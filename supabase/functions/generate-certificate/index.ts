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
    width: 200,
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

  // Load images in parallel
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
    `${order.rua}, ${order.numero}${order.complemento ? " - " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${formatCEP(String(order.cep || ""))}`
  );

  const now = new Date();
  const emissaoDate = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const emissaoTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const emissao = `${emissaoDate} - ${emissaoTime}`;

  const marginLeft = 50;
  const marginRight = width - 50;
  const contentWidth = marginRight - marginLeft;
  const darkGray = rgb(0.2, 0.2, 0.2);
  const medGray = rgb(0.4, 0.4, 0.4);
  const lightGray = rgb(0.6, 0.6, 0.6);
  const green = rgb(0.22, 0.63, 0.42);

  // ==========================================
  // HEADER: Logo top-left (new uploaded logo)
  // ==========================================
  const headerDims = headerLogo.scale(1);
  const logoTargetH = 50;
  const logoScale = logoTargetH / headerDims.height;
  const logoW = headerDims.width * logoScale;
  const logoH = logoTargetH;
  page.drawImage(headerLogo, {
    x: marginLeft,
    y: height - 35 - logoH,
    width: logoW,
    height: logoH,
  });

  // ==========================================
  // TOP-RIGHT: QR Code validation box
  // ==========================================
  const boxW = 180;
  const boxH = 140;
  const boxX = marginRight - boxW;
  const boxY = height - 25 - boxH;

  // Light green background
  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: rgb(0.92, 0.97, 0.93),
    borderColor: rgb(0.8, 0.9, 0.82),
    borderWidth: 1,
  });

  // QR Code inside the box
  const qrSize = 60;
  const qrX = boxX + 10;
  const qrY2 = boxY + boxH - 10 - qrSize;
  page.drawImage(qrCodeImage, {
    x: qrX,
    y: qrY2,
    width: qrSize,
    height: qrSize,
  });

  // Text next to QR
  const textX = qrX + qrSize + 8;
  let qrTextY = boxY + boxH - 20;

  const qrTexts = [
    { text: "Valide este", bold: true },
    { text: "Atestado!", bold: true },
    { text: "", bold: false },
    { text: "Escaneie o QR Code", bold: false },
    { text: "ou acesse o link", bold: false },
    { text: "abaixo.", bold: false },
  ];
  for (const item of qrTexts) {
    if (item.text) {
      page.drawText(item.text, {
        x: textX,
        y: qrTextY,
        size: item.bold ? 8 : 6.5,
        font: item.bold ? helveticaBold : helvetica,
        color: item.bold ? darkGray : green,
      });
    }
    qrTextY -= item.bold ? 12 : 9;
  }

  // Validation link below QR
  const linkText = removeAccents(`docmedonline.lovable.app/validar/${orderId}`);
  const linkLines = wrapText(linkText, helvetica, 5, boxW - 20);
  let linkY = boxY + 18;
  for (const line of linkLines) {
    page.drawText(line, {
      x: boxX + 10,
      y: linkY,
      size: 5,
      font: helvetica,
      color: green,
    });
    linkY -= 8;
  }

  // ==========================================
  // HORIZONTAL LINE below header
  // ==========================================
  const headerLineY = height - 140;
  page.drawLine({
    start: { x: marginLeft, y: headerLineY },
    end: { x: marginRight, y: headerLineY },
    thickness: 0.5,
    color: rgb(0.85, 0.85, 0.85),
  });

  // ==========================================
  // PATIENT INFO
  // ==========================================
  let curY = headerLineY - 25;

  page.drawText("Paciente:", {
    x: marginLeft, y: curY, size: 9, font: helvetica, color: medGray,
  });
  curY -= 18;

  page.drawText(removeAccents(nome), {
    x: marginLeft, y: curY, size: 14, font: helveticaBold, color: darkGray,
  });
  curY -= 20;

  const col1 = marginLeft;
  const col2 = 200;
  const col3 = 330;

  page.drawText("CPF do Paciente:", {
    x: col1, y: curY, size: 7.5, font: helvetica, color: lightGray,
  });
  page.drawText("Nascimento:", {
    x: col2, y: curY, size: 7.5, font: helvetica, color: lightGray,
  });
  page.drawText(removeAccents("Emissao:"), {
    x: col3, y: curY, size: 7.5, font: helvetica, color: lightGray,
  });
  curY -= 14;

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

  page.drawText(removeAccents("Endereco:"), {
    x: col1, y: curY, size: 7.5, font: helvetica, color: lightGray,
  });
  curY -= 14;

  page.drawText(removeAccents(endereco), {
    x: col1, y: curY, size: 8, font: helvetica, color: darkGray,
  });
  curY -= 30;

  // ==========================================
  // HORIZONTAL LINE
  // ==========================================
  page.drawLine({
    start: { x: marginLeft, y: curY },
    end: { x: marginRight, y: curY },
    thickness: 0.5,
    color: rgb(0.85, 0.85, 0.85),
  });
  curY -= 40;

  // ==========================================
  // TITLE: "Atestado Medico"
  // ==========================================
  const title = removeAccents("Atestado Medico");
  const titleSize = 22;
  const titleWidth = helveticaBold.widthOfTextAtSize(title, titleSize);
  page.drawText(title, {
    x: (width - titleWidth) / 2,
    y: curY,
    size: titleSize,
    font: helveticaBold,
    color: medGray,
  });
  curY -= 50;

  // ==========================================
  // CID
  // ==========================================
  page.drawText(`CID: ${cid}`, {
    x: marginLeft, y: curY, size: 11, font: helveticaBold, color: darkGray,
  });
  curY -= 30;

  // ==========================================
  // BODY TEXT
  // ==========================================
  const bodyText = removeAccents(
    `Esteve sob cuidados profissionais no dia ${dataInicio} e devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`
  );
  const bodyLines = wrapText(bodyText, helvetica, 10, contentWidth);
  for (const line of bodyLines) {
    page.drawText(line, {
      x: marginLeft, y: curY, size: 10, font: helvetica, color: darkGray,
    });
    curY -= 16;
  }

  // ==========================================
  // BOTTOM SECTION: Footer image (replaces old text)
  // ==========================================
  const footerDims = footerLogo.scale(1);
  const footerTargetW = contentWidth;
  const footerScale2 = footerTargetW / footerDims.width;
  const footerW = footerTargetW;
  const footerH = footerDims.height * footerScale2;
  const footerY = 40;

  page.drawImage(footerLogo, {
    x: marginLeft,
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
