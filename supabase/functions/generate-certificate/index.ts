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
  // Respiratórias
  "alergia respiratoria": "J30.4",
  "amigdalite": "J03.9",
  "asma": "J45.9",
  "bronquite": "J40",
  "covid-19": "U07.1",
  "covid 19": "U07.1",
  "covid": "U07.1",
  "gripe": "J11",
  "sinusite": "J32.9",
  // Infecciosas e Virais
  "conjuntivite": "H10.9",
  "dengue": "A90",
  "gastroenterite viral": "A08.4",
  "herpes": "B00.9",
  "mononucleose": "B27.9",
  "otite": "H66.9",
  "virose": "B34.9",
  "infeccao viral(virose)": "B34.9",
  "infeccao viral": "B34.9",
  // Gastrointestinais e Urinárias
  "colica renal": "N23",
  "gastrite": "K29.7",
  "infeccao urinaria": "N39.0",
  "intoxicacao alimentar": "A05.9",
  "refluxo": "K21.9",
  "cistite": "N30.9",
  "diarreia infecciosa": "A09",
  // Dor e Musculoesqueléticas
  "cervicalgia": "M54.2",
  "dor lombar": "M54.5",
  "lombalgia(dor lombar)": "M54.5",
  "lombalgia": "M54.5",
  "enxaqueca": "G43.9",
  "tendinite": "M77.9",
  "torcicolo": "M43.6",
  // Crônicas e Outras
  "ansiedade": "F41.1",
  "crise de panico": "F41.0",
  "depressao": "F32.9",
  "estresse agudo": "F43.0",
  "hipertensao": "I10",
  "insonia": "G47.0",
  "labirintite": "H81.0",
  "vertigem": "R42",
  "diabetes": "E14",
  "hepatite a": "B15.9",
  "zika virus": "A92.5",
  "chikungunya": "A92.0",
  "aptidao para piscina": "Z02.8",
};

function normalizeKey(s: string): string {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function lookupCid(sintoma: string): string {
  const k = normalizeKey(sintoma);
  if (cidMap[k]) return cidMap[k];
  // tentar match parcial
  for (const [key, val] of Object.entries(cidMap)) {
    if (k.includes(key) || key.includes(k)) return val;
  }
  return "Z76.0";
}

function resolveCids(doenca: string): string {
  const partes = String(doenca || "")
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (partes.length === 0) return "";
  const cids = partes.map(lookupCid);
  // remover duplicatas preservando ordem
  return Array.from(new Set(cids)).join(", ");
}

const STORAGE_BASE = "https://smusicvizfeoeilqitxq.supabase.co/storage/v1/object/public/certificates";
const VALIDATION_BASE = "https://docmedonline.lovable.app/validar";

// WinAnsi (cp1252) supports common Portuguese accents (á é í ó ú ã õ â ê ô ç …).
// We only strip characters that the standard Helvetica encoding cannot render,
// so palavras como "Médico", "Emissão", "Endereço" mantêm seus acentos no PDF.
const WIN_ANSI_SAFE = /[^\x00-\x7F\u00A0-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g;
function removeAccents(str: string): string {
  return str.normalize("NFC").replace(WIN_ANSI_SAFE, "");
}

async function fetchImage(url: string): Promise<Uint8Array> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch image: ${url}`);
  return new Uint8Array(await resp.arrayBuffer());
}

function wrapText(text: string, font: any, fontSize: number, maxWidth: number): string[] {
  // Normalize line breaks and split on explicit newlines first, then wrap each paragraph.
  const paragraphs = String(text).replace(/\r\n?/g, "\n").split("\n");
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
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
  }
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

async function generatePDF(order: Record<string, unknown>, orderId: string, doctor: { nome: string; crm: string; endereco: string } | null, supabase: any, preview = false): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const isVercel = (order.source as string) === "vercel";
  const validationUrl = isVercel
    ? `${VALIDATION_BASE}-vercel/${orderId}`
    : `${VALIDATION_BASE}/${orderId}`;

  // Check for per-order custom logo first, then global setting, then default
  let headerLogoUrl = `${STORAGE_BASE}/logo_header.jpeg`;
  let bodyTemplate = "Esteve sob cuidados profissionais no dia {data} e deverá permanecer em repouso a partir de hoje ({data}) por {dias} dia(s).";
  const orderLogoUrl = order.custom_logo_url as string | null;
  if (orderLogoUrl) {
    headerLogoUrl = orderLogoUrl.split("?")[0];
  }

  const { data: settingsRows } = await supabase
    .from("app_settings")
    .select("key, value")
    .in("key", ["certificate_logo_url", "certificate_body_template"]);
  if (settingsRows) {
    for (const row of settingsRows as Array<{ key: string; value: string }>) {
      if (row.key === "certificate_logo_url" && !orderLogoUrl && row.value) {
        headerLogoUrl = row.value.split("?")[0];
      }
      if (row.key === "certificate_body_template" && row.value) {
        bodyTemplate = row.value;
      }
    }
  }

  // Per-order custom body text overrides global template
  const orderBody = order.certificate_body as string | null;
  if (orderBody && orderBody.trim()) {
    bodyTemplate = orderBody;
  }

  const [headerLogoBytes, icpLogoBytes, qrCodeBytes] = await Promise.all([
    fetchImage(headerLogoUrl),
    fetchImage(`${STORAGE_BASE}/icp_brasil.png`),
    generateQRCodePng(validationUrl),
  ]);

  // Detect format: JPG starts with 0xFF 0xD8, otherwise assume PNG
  const isJpg = headerLogoBytes[0] === 0xFF && headerLogoBytes[1] === 0xD8;
  const headerLogo = isJpg ? await pdfDoc.embedJpg(headerLogoBytes) : await pdfDoc.embedPng(headerLogoBytes);
  const icpLogo = await pdfDoc.embedPng(icpLogoBytes);
  const qrCodeImage = await pdfDoc.embedPng(qrCodeBytes);

  // Extract order data
  const nome = String(order.nome_completo || "").toUpperCase();
  const cpf = formatCPF(String(order.cpf || ""));
  const dataNasc = formatDateBR(String(order.data_nascimento || ""));
  const dataInicio = formatDateBR(String(order.data_inicio || ""));
  const diasAfastamento = Number(order.dias_afastamento || 1);
  const doenca = String(order.doenca || "");
  const cid = resolveCids(doenca);
  const endereco = removeAccents(
    `${order.rua}, ${order.numero}${order.complemento ? " " + order.complemento : ""} - ${order.bairro}, ${order.cidade} - ${order.estado}, ${formatCEP(String(order.cep || ""))}`
  );

  const now = new Date(order.created_at || new Date());
  const brFormatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  });
  const parts = brFormatter.formatToParts(now);
  const p = (type: string) => parts.find(p => p.type === type)?.value || "00";
  const emissaoDate = `${p("day")}/${p("month")}/${p("year")}`;
  const emissaoTime = `${p("hour")}:${p("minute")}:${p("second")}`;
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
  // PATIENT SECTION (must start below QR box)
  // =============================================
  const qrBoxBottom = boxY - 10;
  let curY = Math.min(height - 130, qrBoxBottom - 5);

  // "Paciente:" label
  page.drawText("Paciente:", {
    x: mL, y: curY, size: 10, font: helveticaBold, color: darkGray,
  });
  curY -= 22;

  // Patient name - wrap if too long to avoid overlapping QR box area
  const nameMaxW = cW * 0.6;
  const nameLines = wrapText(removeAccents(nome), helveticaBold, 16, nameMaxW);
  for (const nl of nameLines) {
    page.drawText(nl, {
      x: mL, y: curY, size: 16, font: helveticaBold, color: black,
    });
    curY -= 20;
  }
  curY -= 4;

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
  page.drawText(removeAccents("Emissão:"), {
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
  page.drawText(removeAccents("Endereço:"), {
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
  // TITLE: "Atestado Médico" (centered, large bold)
  // =============================================
  const title = removeAccents("Atestado Médico");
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
  // CID (bold, left-aligned) — omitido se vazio
  // =============================================
  if (cid) {
    page.drawText(`CID: ${cid}`, {
      x: mL, y: curY, size: 12, font: helveticaBold, color: black,
    });
    curY -= 28;
  }

  // =============================================
  // BODY TEXT
  // =============================================
  const bodyText = removeAccents(
    bodyTemplate
      .replace(/\{data\}/g, dataInicio)
      .replace(/\{dias\}/g, String(diasAfastamento))
  );
  const bodyLines = wrapText(bodyText, helvetica, 10.5, cW);
  for (const line of bodyLines) {
    page.drawText(line, {
      x: mL, y: curY, size: 10.5, font: helvetica, color: darkGray,
    });
    curY -= 16;
  }

  // =============================================
  // FOOTER SECTION: ICP Brasil logo + text, programmatically drawn
  // =============================================
  const footerBaseY = 75;

  // Horizontal separator above footer
  page.drawLine({
    start: { x: mL, y: footerBaseY + 50 },
    end: { x: mR, y: footerBaseY + 50 },
    thickness: 0.8,
    color: lineGray,
  });

  // ICP Brasil logo centered-left
  const icpDims = icpLogo.scale(1);
  const icpTargetH = 38;
  const icpScl = icpTargetH / icpDims.height;
  const icpW = icpDims.width * icpScl;
  
  // Center the logo + text block together
  const icpGap = 10;
  const icpTextMaxW = 300;
  const icpBlockW = icpW + icpGap + icpTextMaxW;
  const icpBlockX = (width - icpBlockW) / 2;
  
  const icpY = footerBaseY + 5;
  page.drawImage(icpLogo, {
    x: icpBlockX, y: icpY, width: icpW, height: icpTargetH,
  });

  // ICP text to the right of the logo
  const icpTextX = icpBlockX + icpW + icpGap;
  const icpText = removeAccents("ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRÃO ICP-BRASIL AMPARADO PELA MEDIDA PROVISÓRIA 2200-2/2001");
  const icpLines = wrapText(icpText, helveticaBold, 6.5, icpTextMaxW);
  let icpTextY = icpY + icpTargetH - 6;
  for (const line of icpLines) {
    page.drawText(line, {
      x: icpTextX, y: icpTextY, size: 6.5, font: helveticaBold, color: darkGray,
    });
    icpTextY -= 9;
  }

  // Doctor info - centered (use doctor from DB or fallback)
  const drNome = doctor ? doctor.nome : "NAIR NELMA ROCHA CAMPOS DA SILVA";
  const drCrm = doctor ? doctor.crm : "CRM/MA 2347";

  // Use hospital address selected by client, fallback to doctor address
  const hospitalEndereco = order.unidade_endereco
    ? `${order.unidade_nome} - ${order.unidade_endereco}`
    : (doctor ? doctor.endereco : "");

  const drText = removeAccents(`Dr(a). ${drNome} | ${drCrm}`);
  const drW = helveticaBold.widthOfTextAtSize(drText, 7.5);
  page.drawText(drText, {
    x: (width - drW) / 2, y: footerBaseY - 8, size: 7.5, font: helveticaBold, color: darkGray,
  });

  // Hospital address - centered (may need wrapping)
  const addrText = removeAccents(hospitalEndereco);
  const addrLines = wrapText(addrText, helvetica, 6.5, cW);
  let addrY = footerBaseY - 20;
  for (const line of addrLines) {
    const addrW = helvetica.widthOfTextAtSize(line, 6.5);
    page.drawText(line, {
      x: (width - addrW) / 2, y: addrY, size: 6.5, font: helvetica, color: medGray,
    });
    addrY -= 9;
  }

  // CID disclaimer - centered
  const cidDisclaimer = removeAccents("A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante legal), conforme Art. 5º CFM 1658/02.");
  const cidW = helvetica.widthOfTextAtSize(cidDisclaimer, 6);
  page.drawText(cidDisclaimer, {
    x: (width - cidW) / 2, y: footerBaseY - 33, size: 6, font: helvetica, color: labelGray,
  });

  // Marca d'água de prévia (desenhada por cima de todo o conteúdo)
  if (preview) {
    const { degrees } = await import("npm:pdf-lib@1.17.1");
    const watermarkColor = rgb(0.85, 0.15, 0.15);
    const wmText = "PREVIA - AGUARDANDO PAGAMENTO";
    const wmSize = 34;
    const wmFont = helveticaBold;
    const wmW = wmFont.widthOfTextAtSize(wmText, wmSize);
    // Desenha 3 faixas diagonais cobrindo a página
    const positions = [
      { x: 40, y: height * 0.25 },
      { x: 20, y: height * 0.55 },
      { x: 0,  y: height * 0.85 },
    ];
    for (const pos of positions) {
      page.drawText(wmText, {
        x: pos.x,
        y: pos.y,
        size: wmSize,
        font: wmFont,
        color: watermarkColor,
        opacity: 0.22,
        rotate: degrees(30),
      });
      // Segunda passagem para reforço visual
      page.drawText(wmText, {
        x: pos.x + wmW * 0.15,
        y: pos.y - 24,
        size: wmSize,
        font: wmFont,
        color: watermarkColor,
        opacity: 0.18,
        rotate: degrees(30),
      });
    }
  }

  return await pdfDoc.save();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;

    const body = await req.json();
    const { orderId, keepStatus, preview } = body || {};
    const isPreview = preview === true;

    // --- Authorization check ---
    // Modo "preview" (chamado pelo cliente final logo após criar o pedido):
    //   aceita o anon key (qualquer chamada autenticada pelo SDK público).
    // Modo oficial: continua exigindo service role OU usuário admin.
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const isServiceRole = token === supabaseKey;
    if (!isServiceRole && !isPreview) {
      const userClient = createClient(supabaseUrl, supabaseAnon, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData?.user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const adminCheck = createClient(supabaseUrl, supabaseKey);
      const { data: isAdmin } = await adminCheck.rpc("has_role", { _user_id: userData.user.id, _role: "admin" });
      const { data: isVercelAdmin } = await adminCheck.rpc("has_role", { _user_id: userData.user.id, _role: "vercel_admin" });
      if (!isAdmin && !isVercelAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: "orderId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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

    // Look up doctor by patient's state
    const { data: doctorData } = await supabase
      .from("doctors")
      .select("nome, crm, endereco")
      .eq("estado", order.estado)
      .limit(1)
      .single();

    // Per-document overrides (admin pode trocar nome/CRM do médico em "Editar")
    const nomeOverride = typeof (order as any).doctor_nome_override === "string"
      ? (order as any).doctor_nome_override.trim()
      : "";
    const crmOverride = typeof (order as any).doctor_crm_override === "string"
      ? (order as any).doctor_crm_override.trim()
      : "";
    const effectiveDoctor = (nomeOverride || crmOverride)
      ? {
          nome: nomeOverride || doctorData?.nome || "",
          crm: crmOverride || doctorData?.crm || "",
          endereco: doctorData?.endereco || "",
        }
      : doctorData;

    const pdfBytes = await generatePDF(order, orderId, effectiveDoctor, supabase, isPreview);


    const fileName = isPreview ? `preview_${orderId}.pdf` : `atestado_${orderId}.pdf`;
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

    const cacheBustedUrl = `${urlData.publicUrl}?t=${Date.now()}`;

    // Modo preview: NÃO atualiza orders, NÃO envia e-mail, NÃO notifica utmify.
    if (isPreview) {
      return new Response(
        JSON.stringify({ previewUrl: cacheBustedUrl }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const updatePayload: Record<string, unknown> = { pdf_url: cacheBustedUrl };
    if (!keepStatus) {
      updatePayload.status = "completed";
    }
    await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId);

    // Send certificate by email (non-blocking)
    if (order.email && !keepStatus) {
      try {
        const emailResp = await fetch(`${supabaseUrl}/functions/v1/send-transactional-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            templateName: "certificate-ready",
            recipientEmail: order.email,
            idempotencyKey: `certificate-ready-${orderId}`,
            templateData: {
              name: order.nome_completo,
              pdfUrl: cacheBustedUrl,
              orderId,
            },
          }),
        });
        console.log(`Certificate email enqueued: ${emailResp.status}`);
      } catch (emailErr) {
        console.error("Certificate email failed (non-blocking):", emailErr);
      }
    }

    // Notify Utmify (silent – don't block certificate delivery)
    try {
      const utmifyResp = await fetch(`${supabaseUrl}/functions/v1/notify-utmify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ order, status: "paid" }),
      });
      console.log(`Utmify notification sent: ${utmifyResp.status}`);
    } catch (utmifyErr) {
      console.error("Utmify notification failed (non-blocking):", utmifyErr);
    }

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
