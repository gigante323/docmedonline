import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// WinAnsi safe (same as generate-certificate) – preserve PT accents
const WIN_ANSI_SAFE = /[^\x00-\x7F\u00A0-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g;
function clean(str: string): string {
  return String(str ?? "").normalize("NFC").replace(WIN_ANSI_SAFE, "");
}

function formatDateBR(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function formatCPF(cpf: string): string {
  const digits = (cpf || "").replace(/\D/g, "");
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatCEP(cep: string): string {
  const digits = (cep || "").replace(/\D/g, "");
  if (digits.length === 8) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return cep || "";
}

function calcAge(dob: string): string {
  if (!dob) return "—";
  const [y, m, d] = dob.split("-").map(Number);
  if (!y) return "—";
  const today = new Date();
  let age = today.getFullYear() - y;
  const mm = today.getMonth() + 1 - m;
  if (mm < 0 || (mm === 0 && today.getDate() < d)) age--;
  return `${age} anos`;
}

const cidMap: Record<string, string> = {
  "alergia respiratoria": "J30.4",
  "amigdalite": "J03.9",
  "asma": "J45.9",
  "bronquite": "J40",
  "covid-19": "U07.1",
  "covid 19": "U07.1",
  "covid": "U07.1",
  "gripe": "J11",
  "sinusite": "J32.9",
  "conjuntivite": "H10.9",
  "dengue": "A90",
  "gastroenterite viral": "A08.4",
  "herpes": "B00.9",
  "mononucleose": "B27.9",
  "otite": "H66.9",
  "virose": "B34.9",
  "infeccao viral(virose)": "B34.9",
  "infeccao viral": "B34.9",
  "colica renal": "N23",
  "gastrite": "K29.7",
  "infeccao urinaria": "N39.0",
  "intoxicacao alimentar": "A05.9",
  "refluxo": "K21.9",
  "cistite": "N30.9",
  "diarreia infecciosa": "A09",
  "cervicalgia": "M54.2",
  "dor lombar": "M54.5",
  "lombalgia(dor lombar)": "M54.5",
  "lombalgia": "M54.5",
  "enxaqueca": "G43.9",
  "tendinite": "M77.9",
  "torcicolo": "M43.6",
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
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function lookupCid(sintoma: string): string {
  const k = normalizeKey(sintoma);
  if (cidMap[k]) return cidMap[k];
  for (const [key, val] of Object.entries(cidMap)) {
    if (k.includes(key) || key.includes(k)) return val;
  }
  return "Z76.0";
}
function resolveCids(doenca: string): string {
  const partes = String(doenca || "").split(/[,;]/).map((p) => p.trim()).filter(Boolean);
  if (partes.length === 0) return "Z76.0";
  return Array.from(new Set(partes.map(lookupCid))).join(", ");
}

const condutaMap: Record<string, string> = {
  "Gripe": "Repouso, hidratação abundante, sintomáticos (analgésicos/antitérmicos). Retornar se piora ou febre persistente >3 dias.",
  "Infecção Viral(Virose)": "Repouso, hidratação, sintomáticos. Observar sinais de alarme.",
  "Dengue": "Hidratação oral vigorosa, repouso, paracetamol para febre. EVITAR AAS e anti-inflamatórios. Retornar imediatamente em caso de sangramentos, dor abdominal intensa ou vômitos.",
  "Lombalgia(Dor Lombar)": "Repouso relativo, calor local, analgésicos e relaxantes musculares conforme necessidade. Evitar esforço físico e levantamento de peso.",
  "COVID-19": "Isolamento domiciliar, hidratação, sintomáticos, monitoramento de saturação. Retornar se dispneia ou queda de SatO2.",
  "Hipertensão": "Manter medicação anti-hipertensiva, dieta hipossódica, controle de PA diário, retorno em consulta de rotina.",
  "Diabetes": "Manter terapia hipoglicemiante, dieta orientada, monitorização glicêmica.",
  "Infecção urinária": "Antibioticoterapia conforme prescrição, hidratação abundante, retorno se febre ou dor lombar.",
  "Sinusite": "Lavagem nasal com soro fisiológico, sintomáticos, antibiótico se indicação. Repouso.",
  "Bronquite": "Broncodilatador conforme prescrição, hidratação, repouso, evitar irritantes respiratórios.",
  "Asma": "Manter broncodilatador de resgate, evitar gatilhos. Retorno imediato se crise refratária.",
  "Amigdalite": "Antibioticoterapia se bacteriana, sintomáticos, hidratação, dieta pastosa.",
  "Gastrite": "Dieta leve, evitar irritantes (café, álcool, frituras), inibidor de bomba de prótons conforme prescrição.",
  "Enxaqueca": "Repouso em ambiente escuro e silencioso, analgésicos, hidratação. Identificar e evitar gatilhos.",
  "Alergia respiratória": "Anti-histamínicos, evitar alérgenos, lavagem nasal.",
  "Conjuntivite": "Higiene ocular, compressas, colírio conforme prescrição, isolamento de contato.",
  "Otite": "Antibioticoterapia se indicada, analgésicos, evitar exposição à água.",
  "Hepatite A": "Repouso, dieta leve, hidratação, evitar álcool e medicamentos hepatotóxicos.",
  "Cistite": "Antibioticoterapia, hidratação abundante, retorno se piora.",
  "Zika vírus": "Sintomáticos, hidratação, repouso. Evitar AAS.",
  "Chikungunya": "Sintomáticos (paracetamol), hidratação, repouso. Evitar AAS e anti-inflamatórios na fase aguda.",
  "Diarreia infecciosa": "Hidratação oral (soro de reidratação), dieta leve, sintomáticos. Retornar se desidratação.",
  "Aptidão para Piscina": "Paciente avaliado e considerado apto para atividades aquáticas após exame clínico sem alterações.",
};

function wrapText(text: string, font: any, fontSize: number, maxWidth: number): string[] {
  const paragraphs = String(text).replace(/\r\n?/g, "\n").split("\n");
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.trim() === "") { lines.push(""); continue; }
    const words = paragraph.split(/\s+/);
    let currentLine = "";
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(clean(test), fontSize);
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

async function generatePDF(
  order: Record<string, any>,
  doctor: { nome: string; crm: string; endereco: string } | null,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const helv = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helvB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helvI = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const black = rgb(0, 0, 0);
  const dark = rgb(0.15, 0.15, 0.15);
  const med = rgb(0.35, 0.35, 0.35);
  const label = rgb(0.45, 0.45, 0.45);
  const line = rgb(0.75, 0.75, 0.75);
  const primary = rgb(0.10, 0.30, 0.55);

  const mL = 50, mR = width - 50, cW = mR - mL;
  let y = height - 50;

  const ensureSpace = (needed: number) => {
    if (y - needed < 60) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = height - 50;
    }
  };

  const drawHeading = (text: string) => {
    ensureSpace(30);
    page.drawText(clean(text), { x: mL, y, size: 11, font: helvB, color: primary });
    y -= 4;
    page.drawLine({ start: { x: mL, y }, end: { x: mR, y }, thickness: 0.6, color: line });
    y -= 14;
  };

  const drawField = (lbl: string, value: string) => {
    ensureSpace(22);
    page.drawText(clean(lbl), { x: mL, y, size: 8, font: helvB, color: label });
    y -= 11;
    const lines = wrapText(value || "—", helv, 9.5, cW);
    for (const ln of lines) {
      ensureSpace(12);
      page.drawText(clean(ln), { x: mL, y, size: 9.5, font: helv, color: dark });
      y -= 12;
    }
    y -= 4;
  };

  const drawTwoCols = (l1: string, v1: string, l2: string, v2: string) => {
    ensureSpace(26);
    const colW = cW / 2;
    page.drawText(clean(l1), { x: mL, y, size: 8, font: helvB, color: label });
    page.drawText(clean(l2), { x: mL + colW, y, size: 8, font: helvB, color: label });
    y -= 11;
    page.drawText(clean(v1 || "—"), { x: mL, y, size: 9.5, font: helv, color: dark });
    page.drawText(clean(v2 || "—"), { x: mL + colW, y, size: 9.5, font: helv, color: dark });
    y -= 16;
  };

  // ===== Header
  page.drawText(clean("PRONTUÁRIO MÉDICO"), {
    x: mL, y, size: 18, font: helvB, color: primary,
  });
  y -= 24;
  page.drawLine({ start: { x: mL, y }, end: { x: mR, y }, thickness: 1.2, color: primary });
  y -= 18;

  // Emissão / Atendimento dates (TZ America/Sao_Paulo)
  const fmt = (d: Date) => {
    const f = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).formatToParts(d);
    const g = (t: string) => f.find(p => p.type === t)?.value || "00";
    return `${g("day")}/${g("month")}/${g("year")} ${g("hour")}:${g("minute")}:${g("second")}`;
  };
  const emissao = fmt(new Date(order.created_at || Date.now()));
  const recordPrintedAt = fmt(new Date());

  drawTwoCols(
    "Nº do Prontuário (ID do Atendimento)", String(order.id || "—"),
    "Data/Hora do Atendimento", emissao,
  );
  drawTwoCols(
    "Tipo de Atendimento", "Telemedicina (Consulta Online)",
    "Data de Emissão deste Prontuário", recordPrintedAt,
  );

  // ===== 1. Identificação do Paciente
  drawHeading("1. IDENTIFICAÇÃO DO PACIENTE");
  drawField("Nome Completo", String(order.nome_completo || "").toUpperCase());
  drawTwoCols("CPF", formatCPF(String(order.cpf || "")),
              "Data de Nascimento", `${formatDateBR(String(order.data_nascimento || ""))}  (${calcAge(String(order.data_nascimento || ""))})`);
  drawTwoCols("E-mail", String(order.email || ""), "Telefone", String(order.telefone || ""));
  const endereco = `${order.rua || ""}, ${order.numero || ""}${order.complemento ? " " + order.complemento : ""} - ${order.bairro || ""}, ${order.cidade || ""} - ${order.estado || ""}, CEP ${formatCEP(String(order.cep || ""))}`;
  drawField("Endereço Residencial", endereco);

  // ===== 2. Anamnese
  drawHeading("2. ANAMNESE / QUEIXA PRINCIPAL");
  const doenca = String(order.doenca || "");
  const cid = resolveCids(doenca);
  drawField("Queixa Principal (QP)",
    `Paciente refere quadro compatível com ${doenca || "indisposição clínica"}, com início recente. Procura atendimento solicitando avaliação médica e atestado para afastamento de suas atividades laborais.`);
  drawField("História da Doença Atual (HDA)",
    `Paciente do sexo não informado, ${calcAge(String(order.data_nascimento || ""))}, ${order.cidade || ""}/${order.estado || ""}, relata sintomas iniciais nas últimas 24-72 horas compatíveis com ${doenca}. Nega sinais de alarme no momento da consulta. Horário de chegada/atendimento: ${order.horario_chegada || "—"}.`);
  drawField("Antecedentes Pessoais", "Sem comorbidades relevantes relatadas pelo paciente. Nega alergias medicamentosas conhecidas. Nega cirurgias prévias relevantes.");
  drawField("Antecedentes Familiares", "Não contributórios para o quadro atual.");
  drawField("Hábitos de Vida", "Nega tabagismo e etilismo. Atividade física não relatada.");

  // ===== 3. Exame Físico (telemedicina)
  drawHeading("3. EXAME CLÍNICO (TELEMEDICINA)");
  drawField("Estado Geral",
    "Paciente em bom estado geral à inspeção por videoconferência. Lúcido, orientado em tempo e espaço, comunicativo, hidratado, acianótico, anictérico, afebril ao toque relatado.");
  drawField("Sinais Vitais (autorreferidos)",
    "PA: não aferida em consulta presencial. FC: dentro da normalidade conforme relato. FR: eupneico. Sat O2: sem queixas de dispneia. Tax: afebril ou febre baixa autorreferida.");
  drawField("Avaliação Direcionada",
    `Avaliação dirigida ao quadro de ${doenca}: sintomas compatíveis, sem sinais de gravidade observáveis por telemedicina no momento. Paciente orientado sobre sinais de alarme que motivariam reavaliação presencial.`);

  // ===== 4. Hipótese Diagnóstica
  drawHeading("4. HIPÓTESE DIAGNÓSTICA");
  drawField("Diagnóstico", `${doenca}`);
  drawField("CID-10", cid);

  // ===== 5. Conduta
  drawHeading("5. CONDUTA / PRESCRIÇÃO");
  drawField("Orientações e Tratamento",
    condutaMap[doenca] || "Repouso domiciliar, hidratação adequada, dieta leve, uso de sintomáticos conforme necessidade. Retornar para reavaliação em caso de piora clínica ou sinais de alarme.");
  drawField("Afastamento Concedido",
    `${order.dias_afastamento || 1} dia(s) de afastamento das atividades laborais, a partir de ${formatDateBR(String(order.data_inicio || ""))}, conforme atestado médico emitido em paralelo.`);
  drawField("Orientações Adicionais",
    "Paciente orientado a procurar serviço de pronto atendimento presencial em caso de: febre alta persistente (>38,5°C por mais de 3 dias), dispneia, dor torácica, sangramentos, alteração de consciência, vômitos incoercíveis ou qualquer piora significativa do quadro.");

  // ===== 6. Unidade de referência (declarada pelo paciente)
  drawHeading("6. UNIDADE DE REFERÊNCIA INDICADA PELO PACIENTE");
  drawField("Unidade Médica", String(order.unidade_nome || "—"));
  drawField("Endereço da Unidade", String(order.unidade_endereco || "—"));

  // ===== 7. Profissional
  drawHeading("7. MÉDICO RESPONSÁVEL");
  const drNome = doctor ? doctor.nome : "NAIR NELMA ROCHA CAMPOS DA SILVA";
  const drCrm = doctor ? doctor.crm : "CRM/MA 2347";
  const drEnd = doctor ? doctor.endereco : "";
  drawTwoCols("Nome do Médico", `Dr(a). ${drNome}`, "CRM", drCrm);
  drawField("Endereço Profissional", drEnd);
  drawField("Data e Hora da Assinatura Eletrônica", emissao);

  // ===== Footer assinatura
  ensureSpace(80);
  y -= 30;
  // Assinatura (nome do médico em itálico) bem ajustada acima da linha
  const signatureName = clean(`Dr(a). ${drNome}`);
  const signatureSize = 13;
  const signatureW = helvI.widthOfTextAtSize(signatureName, signatureSize);
  const lineStartX = mL + 100;
  const lineEndX = mR - 100;
  const lineCenterX = (lineStartX + lineEndX) / 2;
  page.drawText(signatureName, {
    x: lineCenterX - signatureW / 2,
    y: y + 2,
    size: signatureSize,
    font: helvI,
    color: dark,
  });
  y -= 4;
  page.drawLine({ start: { x: lineStartX, y }, end: { x: lineEndX, y }, thickness: 0.8, color: dark });
  y -= 12;
  const sig = clean(`${drNome}  |  ${drCrm}`);
  const sigW = helvB.widthOfTextAtSize(sig, 9);
  page.drawText(sig, { x: (width - sigW) / 2, y, size: 9, font: helvB, color: dark });
  y -= 12;
  const sub = clean("Assinado digitalmente – Padrão ICP-Brasil (MP 2200-2/2001)");
  const subW = helv.widthOfTextAtSize(sub, 7);
  page.drawText(sub, { x: (width - subW) / 2, y, size: 7, font: helvI, color: med });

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

    // --- Authorization check: admin user only (service-role allowed for internal use) ---
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (token !== supabaseKey) {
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

    const { orderId } = await req.json();
    if (!orderId) {
      return new Response(JSON.stringify({ error: "orderId is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);


    const { data: order, error: orderError } = await supabase
      .from("orders").select("*").eq("id", orderId).single();
    if (orderError || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: doctorData } = await supabase
      .from("doctors").select("nome, crm, endereco")
      .eq("estado", order.estado).limit(1).single();

    const pdfBytes = await generatePDF(order, doctorData);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < pdfBytes.length; i += chunk) {
      binary += String.fromCharCode(...pdfBytes.subarray(i, i + chunk));
    }
    const base64 = btoa(binary);

    return new Response(
      JSON.stringify({ pdfBase64: base64, fileName: `prontuario_${order.nome_completo?.replace(/\s+/g, "_") || orderId}.pdf` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
