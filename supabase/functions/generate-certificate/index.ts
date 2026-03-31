import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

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

// Remove accents for PDF text (Helvetica doesn't support them well)
function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

async function fetchImage(url: string): Promise<Uint8Array> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch image: ${url}`);
  return new Uint8Array(await resp.arrayBuffer());
}

// Word wrap helper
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

async function generatePDF(order: Record<string, unknown>): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  // Load fonts
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Load logo images
  const [headerLogoBytes, icpLogoBytes] = await Promise.all([
    fetchImage(`${STORAGE_BASE}/logo_header.png`),
    fetchImage(`${STORAGE_BASE}/icp_brasil_logo.png`),
  ]);

  const headerLogo = await pdfDoc.embedPng(headerLogoBytes);
  const icpLogo = await pdfDoc.embedPng(icpLogoBytes);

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
  const darkGray = rgb(0.2, 0.2, 0.2);
  const medGray = rgb(0.4, 0.4, 0.4);
  const lightGray = rgb(0.6, 0.6, 0.6);
  const green = rgb(0.22, 0.63, 0.42);
  const white = rgb(1, 1, 1);

  // ==========================================
  // HEADER: Logo top-left
  // ==========================================
  const logoScale = 0.18;
  const logoW = 800 * logoScale;
  const logoH = 512 * logoScale;
  page.drawImage(headerLogo, {
    x: marginLeft,
    y: height - 40 - logoH,
    width: logoW,
    height: logoH,
  });

  // ==========================================
  // TOP-RIGHT: Green QR validation box
  // ==========================================
  const boxW = 170;
  const boxH = 130;
  const boxX = marginRight - boxW;
  const boxY = height - 30 - boxH;

  // Green background
  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: rgb(0.92, 0.97, 0.93),
    borderColor: rgb(0.8, 0.9, 0.82),
    borderWidth: 1,
  });

  // QR box text
  const qrTexts = [
    "Voce sabia que pode",
    "validar esse mesmo",
    "Atestado no seu celular?",
  ];
  let qrY = boxY + boxH - 18;
  for (const line of qrTexts) {
    page.drawText(line, {
      x: boxX + 10,
      y: qrY,
      size: 7.5,
      font: helveticaBold,
      color: darkGray,
    });
    qrY -= 11;
  }

  // QR instructions
  const qrInstructions = [
    "Escaneie o QR Code ou",
    "acesse: valida-unimed.online",
    "",
    "Se solicitado, clique em 'Validar Documento'",
    "",
    "Confira se as informacoes batem",
    "com o atestado apresentado",
  ];
  qrY -= 5;
  for (const line of qrInstructions) {
    if (line) {
      page.drawText(line, {
        x: boxX + 10,
        y: qrY,
        size: 5.5,
        font: helvetica,
        color: green,
      });
    }
    qrY -= 9;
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

  // "Paciente:"
  page.drawText("Paciente:", {
    x: marginLeft,
    y: curY,
    size: 9,
    font: helvetica,
    color: medGray,
  });
  curY -= 18;

  // Patient Name
  page.drawText(removeAccents(nome), {
    x: marginLeft,
    y: curY,
    size: 14,
    font: helveticaBold,
    color: darkGray,
  });
  curY -= 20;

  // Labels row: CPF | Nascimento | Emissao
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

  // Values row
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

  // Endereco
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
    x: marginLeft,
    y: curY,
    size: 11,
    font: helveticaBold,
    color: darkGray,
  });
  curY -= 30;

  // ==========================================
  // BODY TEXT
  // ==========================================
  const bodyText = removeAccents(
    `Esteve sob cuidados profissionais no dia ${dataInicio} e devera permanecer em repouso a partir de hoje (${dataInicio}) por ${diasAfastamento} dia(s).`
  );
  const bodyLines = wrapText(bodyText, helvetica, 10, marginRight - marginLeft);
  for (const line of bodyLines) {
    page.drawText(line, {
      x: marginLeft,
      y: curY,
      size: 10,
      font: helvetica,
      color: darkGray,
    });
    curY -= 16;
  }

  // ==========================================
  // BOTTOM SECTION
  // ==========================================
  const bottomY = 140;

  // ICP Brasil logo
  const icpScale = 0.07;
  const icpW = 512 * icpScale;
  const icpH = 512 * icpScale;
  page.drawImage(icpLogo, {
    x: marginLeft,
    y: bottomY - 10,
    width: icpW,
    height: icpH,
  });

  // Digital signature text
  const sigTexts = [
    "ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRAO",
    removeAccents("ICP-BRASIL AMPARADO PELA MEDIDA PROVISORIA 2200-2/2001"),
  ];
  let sigY = bottomY + icpH - 15;
  for (const t of sigTexts) {
    page.drawText(t, {
      x: marginLeft + icpW + 10,
      y: sigY,
      size: 5.5,
      font: helveticaBold,
      color: darkGray,
    });
    sigY -= 9;
  }

  // Horizontal line
  const footerLineY = bottomY - 20;
  page.drawLine({
    start: { x: marginLeft, y: footerLineY },
    end: { x: marginRight, y: footerLineY },
    thickness: 0.5,
    color: rgb(0.85, 0.85, 0.85),
  });

  // Doctor info
  const doctorText = "Dr(a). CIBELE NAVARRO DE SOUZA  |  CRM 60647  SP";
  const doctorWidth = helveticaBold.widthOfTextAtSize(doctorText, 8);
  page.drawText(doctorText, {
    x: (width - doctorWidth) / 2,
    y: footerLineY - 18,
    size: 8,
    font: helveticaBold,
    color: darkGray,
  });

  // Clinic address
  const clinicAddr = "Rua Parana, 191 - Vila Matias - Santos/SP. CEP: 11.075-300";
  const clinicAddrWidth = helvetica.widthOfTextAtSize(clinicAddr, 7);
  page.drawText(clinicAddr, {
    x: (width - clinicAddrWidth) / 2,
    y: footerLineY - 30,
    size: 7,
    font: helvetica,
    color: medGray,
  });

  const phone = "Telefone: (13) 3202-6900";
  const phoneWidth = helvetica.widthOfTextAtSize(phone, 7);
  page.drawText(phone, {
    x: (width - phoneWidth) / 2,
    y: footerLineY - 42,
    size: 7,
    font: helvetica,
    color: medGray,
  });

  // Disclaimer
  const disclaimer = removeAccents(
    "A exibicao do CID no atestado medico foi solicitada pelo paciente (ou representante legal), conforme Art. 5o CFM 1658/02."
  );
  const disclaimerWidth = helvetica.widthOfTextAtSize(disclaimer, 5.5);
  page.drawText(disclaimer, {
    x: (width - disclaimerWidth) / 2,
    y: footerLineY - 60,
    size: 5.5,
    font: helvetica,
    color: lightGray,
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
    const pdfBytes = await generatePDF(order);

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
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
