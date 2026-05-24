import { useState, useMemo, useCallback, useEffect } from "react";
import logoImg from "@/assets/logo.png";
import modeloAtestadoImg from "@/assets/modelo-atestado.png";
import { Link, useNavigate } from "react-router-dom";
import UnidadeMedicaStep from "@/components/form/UnidadeMedicaStep";
import EnderecoStep from "@/components/form/EnderecoStep";
import MotivoAfastamentoStep from "@/components/form/MotivoAfastamentoStep";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Briefcase, CalendarCheck, Users, Hospital, GraduationCap, Waves, Dumbbell, PlaneTakeoff, Loader2, type LucideIcon } from "lucide-react";

const tiposAtestado: { nome: string; descricao: string; Icon: LucideIcon }[] = [
  { nome: "Trabalho", descricao: "Justifica ausência e abona faltas no emprego", Icon: Briefcase },
  { nome: "Comparecimento", descricao: "Comprova consulta médica em parte do expediente", Icon: CalendarCheck },
  { nome: "Acompanhamento", descricao: "Para quem levou familiar à consulta ou cirurgia", Icon: Users },
  { nome: "Internação Hospitalar", descricao: "Comprova período de internação em hospital", Icon: Hospital },
  { nome: "Escola/Faculdade/Estágio", descricao: "Justifica falta em aulas, provas ou estágio", Icon: GraduationCap },
  { nome: "Piscina", descricao: "Libera o uso de piscinas em clubes e academias", Icon: Waves },
  { nome: "Aptidão Física", descricao: "Libera academia, corridas e esportes em geral", Icon: Dumbbell },
  { nome: "Cancelamento de Voo", descricao: "Justifica reembolso ou remarcação de passagem aérea por motivo de saúde", Icon: PlaneTakeoff },
];



const diasOptions = [
  { dias: 1, preco: "R$ 39,90" },
  { dias: 2, preco: "R$ 49,90" },
  { dias: 3, preco: "R$ 59,90" },
  { dias: 4, preco: "R$ 69,90" },
  { dias: 5, preco: "R$ 79,90" },
  { dias: 6, preco: "R$ 89,90" },
  { dias: 7, preco: "R$ 99,90" },
];

const totalSteps = 10;

const Formulario = () => {
  // Get current date/time in Brasília (UTC-3)
  const brasiliaDate = useMemo(() => {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const brasiliaMs = utcMs - 3 * 3600000;
    const br = new Date(brasiliaMs);
    const date = br.toISOString().slice(0, 10);
    const time = br.toTimeString().slice(0, 5);
    return { date, time };
  }, []);

  const [step, setStep] = useState(() => {
    const saved = sessionStorage.getItem("form_step");
    return saved ? Number(saved) : 1;
  });
  const [formData, setFormData] = useState(() => {
    const saved = sessionStorage.getItem("form_data");
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return {
      tipoAtestado: "",
      doenca: "",
      dataInicio: brasiliaDate.date,
      horarioChegada: brasiliaDate.time,
      diasAfastamento: "",
      nomeCompleto: "",
      dataNascimento: "",
      cpf: "",
      email: "",
      telefone: "",
      cep: "",
      estado: "",
      cidade: "",
      rua: "",
      numero: "",
      bairro: "",
      complemento: "",
      tipoEstabelecimento: "todos",
      unidadeSelecionada: "",
      unidadeNome: "",
      unidadeEndereco: "",
    };
  });

  // Persist step and form data to sessionStorage
  useEffect(() => {
    sessionStorage.setItem("form_step", String(step));
  }, [step]);

  useEffect(() => {
    sessionStorage.setItem("form_data", JSON.stringify(formData));
  }, [formData]);

  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const formatCPF = (value: string): string => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  };

  const updateField = (field: string, value: string) => {
    if (field === "cpf") {
      value = formatCPF(value);
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const validateCPF = (cpf: string): boolean => {
    const digits = cpf.replace(/\D/g, "");
    if (digits.length !== 11) return false;
    if (/^(\d)\1+$/.test(digits)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += parseInt(digits[i]) * (10 - i);
    let rest = (sum * 10) % 11;
    if (rest === 10) rest = 0;
    if (rest !== parseInt(digits[9])) return false;
    sum = 0;
    for (let i = 0; i < 10; i++) sum += parseInt(digits[i]) * (11 - i);
    rest = (sum * 10) % 11;
    if (rest === 10) rest = 0;
    return rest === parseInt(digits[10]);
  };

  const validateEmail = (email: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 11;
  };

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [modeloLoaded, setModeloLoaded] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(() => sessionStorage.getItem("preview_url"));
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(() => {
    try {
      const raw = sessionStorage.getItem("last_order");
      return raw ? (JSON.parse(raw).orderId as string) : null;
    } catch { return null; }
  });

  const validateStep = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};

    switch (step) {
      case 1:
        if (!formData.tipoAtestado) newErrors.tipoAtestado = "Selecione o tipo de atestado";
        break;
      case 2:
        if (!formData.doenca) newErrors.doenca = "Selecione ao menos um motivo";
        break;
      case 3:
        if (!formData.dataInicio) newErrors.dataInicio = "Selecione a data de início";
        if (!formData.horarioChegada) newErrors.horarioChegada = "Selecione o horário";
        break;
      case 4:
        if (!formData.diasAfastamento) newErrors.diasAfastamento = "Selecione os dias de afastamento";
        break;
      case 5:
        if (!formData.nomeCompleto.trim()) newErrors.nomeCompleto = "Informe o nome completo";
        if (!formData.dataNascimento) newErrors.dataNascimento = "Informe a data de nascimento";
        if (!validateCPF(formData.cpf)) newErrors.cpf = "CPF inválido";
        if (!validateEmail(formData.email)) newErrors.email = "E-mail inválido";
        if (!validatePhone(formData.telefone)) newErrors.telefone = "Telefone inválido (DDD + número)";
        break;
      case 6:
        if (!formData.cep || formData.cep.replace(/\D/g, "").length < 8) newErrors.cep = "Informe um CEP válido";
        if (!formData.estado) newErrors.estado = "Informe o estado";
        if (!formData.cidade) newErrors.cidade = "Informe a cidade";
        if (!formData.rua) newErrors.rua = "Informe a rua";
        if (!formData.numero) newErrors.numero = "Informe o número";
        if (!formData.bairro) newErrors.bairro = "Informe o bairro";
        break;
      case 7:
        if (!formData.unidadeSelecionada) newErrors.unidadeSelecionada = "Selecione uma unidade médica";
        break;
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      const firstError = Object.values(newErrors)[0];
      toast.error(firstError);
      return false;
    }
    return true;
  }, [step, formData]);

  const isStepComplete = useMemo((): boolean => {
    switch (step) {
      case 1: return !!formData.tipoAtestado;
      case 2: return !!formData.doenca;
      case 3: return !!formData.dataInicio && !!formData.horarioChegada;
      case 4: return !!formData.diasAfastamento;
      case 5:
        return !!formData.nomeCompleto.trim() && !!formData.dataNascimento && validateCPF(formData.cpf) && validateEmail(formData.email) && validatePhone(formData.telefone);
      case 6:
        return formData.cep.replace(/\D/g, "").length >= 8 && !!formData.estado && !!formData.cidade && !!formData.rua && !!formData.numero && !!formData.bairro;
      case 7: return !!formData.unidadeSelecionada;
      case 8: return true;
      default: return true;
    }
  }, [step, formData]);

  // Cria o pedido (status pending) e dispara a geração da PRÉVIA do atestado
  // com marca d'água. Reaproveita pedido existente se CPF + data início iguais.
  const ensureOrderAndPreview = useCallback(async (): Promise<boolean> => {
    const dias = formData.diasAfastamento || "1";
    const precoMap: Record<string, string> = { "1": "39.90", "2": "49.90", "3": "59.90", "4": "69.90", "5": "79.90", "6": "89.90", "7": "99.90" };
    const valorNum = precoMap[dias] || "29.90";

    const cpfDigits = (formData.cpf || "").replace(/\D/g, "");
    const dedupeKey = `${cpfDigits}|${formData.dataInicio}`;

    let existing: { orderId: string; key: string } | null = null;
    try {
      const raw = sessionStorage.getItem("last_order");
      existing = raw ? JSON.parse(raw) : null;
    } catch { existing = null; }

    let orderId = existing && existing.key === dedupeKey ? existing.orderId : "";
    const cachedPreview = sessionStorage.getItem("preview_url");

    setPreviewLoading(true);
    try {
      if (!orderId) {
        const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
        const orderSource = host.includes("vercel") ? "vercel" : "main";
        orderId = (typeof crypto !== "undefined" && "randomUUID" in crypto)
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

        const { error } = await (supabase.from("orders").insert({
          id: orderId,
          source: orderSource,
          tipo_atestado: formData.tipoAtestado,
          doenca: formData.doenca,
          data_inicio: formData.dataInicio,
          horario_chegada: formData.horarioChegada,
          dias_afastamento: Number(dias),
          nome_completo: formData.nomeCompleto,
          data_nascimento: formData.dataNascimento,
          cpf: formData.cpf,
          email: formData.email,
          telefone: formData.telefone,
          cep: formData.cep,
          estado: formData.estado,
          cidade: formData.cidade,
          rua: formData.rua,
          numero: formData.numero,
          bairro: formData.bairro,
          complemento: formData.complemento || null,
          unidade_nome: formData.unidadeNome,
          unidade_place_id: formData.unidadeSelecionada,
          unidade_endereco: formData.unidadeEndereco,
          valor: parseFloat(valorNum),
        // deno-lint-ignore no-explicit-any
        }) as any);
        if (error) throw error;

        sessionStorage.setItem("last_order", JSON.stringify({ key: dedupeKey, orderId }));
        sessionStorage.removeItem("pix_cache");
        sessionStorage.removeItem("preview_url");
      }

      setPreviewOrderId(orderId);

      // Reaproveita prévia em cache se for do mesmo pedido
      if (cachedPreview && existing && existing.key === dedupeKey && existing.orderId === orderId) {
        setPreviewUrl(cachedPreview);
      } else {
        setPreviewUrl(null);
        const { data, error: fnErr } = await supabase.functions.invoke("generate-certificate", {
          body: { orderId, preview: true },
        });
        if (fnErr) throw fnErr;
        const url = (data as { previewUrl?: string } | null)?.previewUrl || null;
        if (url) {
          setPreviewUrl(url);
          sessionStorage.setItem("preview_url", url);
        }
      }
      return true;
    } catch (err) {
      console.error("ensureOrderAndPreview failed", err);
      toast.error("Não foi possível gerar a prévia do atestado. Tente novamente.");
      return false;
    } finally {
      setPreviewLoading(false);
    }
  }, [formData]);

  const next = async () => {
    if (!validateStep()) return;
    if (step === 7) {
      const ok = await ensureOrderAndPreview();
      if (!ok) return;
    }
    setStep((s) => Math.min(s + 1, totalSteps));
  };
  const back = () => setStep((s) => Math.max(s - 1, 1));

  const progress = (step / totalSteps) * 100;

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Tipo de Atestado</h2>
            <p className="text-muted-foreground mb-4">Selecione o tipo de atestado que você precisa:</p>
            <div className="space-y-3">
              {tiposAtestado.map((t) => {
                const selected = formData.tipoAtestado === t.nome;
                return (
                  <button
                    type="button"
                    key={t.nome}
                    onClick={() => updateField("tipoAtestado", t.nome)}
                    className={`w-full text-left rounded-xl p-4 border-2 transition-all ${
                      selected
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "border-border bg-card hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <t.Icon className="w-6 h-6 text-foreground shrink-0 mt-0.5" strokeWidth={2} />
                      <div className="flex-1">
                        <div className="font-bold text-foreground">{t.nome}</div>
                        <div className="text-sm text-muted-foreground mt-1">{t.descricao}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      case 2: {
        const selecionados = formData.doenca
          ? String(formData.doenca).split(",").map((s: string) => s.trim()).filter(Boolean)
          : [];
        return (
          <MotivoAfastamentoStep
            selecionados={selecionados}
            onChange={(lista) => updateField("doenca", lista.join(", "))}
            maxSelecao={3}
          />
        );
      }
      case 3:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Data de Início</h2>
            <label className="block text-foreground font-medium mb-2">Selecione a data de início do atestado:</label>
            <input
              type="date"
              value={formData.dataInicio}
              onChange={(e) => updateField("dataInicio", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground mb-4"
            />
            <label className="block text-foreground font-medium mb-2">Horário de chegada ao consultório:</label>
            <input
              type="time"
              value={formData.horarioChegada}
              onChange={(e) => updateField("horarioChegada", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            />
          </div>
        );
      case 4:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Dias de Afastamento</h2>
            <label className="block text-foreground font-medium mb-2">Quantos dias deseja?</label>
            <select
              value={formData.diasAfastamento}
              onChange={(e) => updateField("diasAfastamento", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            >
              <option value="">Selecione</option>
              {diasOptions.map((d) => (
                <option key={d.dias} value={String(d.dias)}>
                  {d.dias} dia{d.dias > 1 ? "s" : ""} - {d.preco}
                </option>
              ))}
            </select>
          </div>
        );
      case 5:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Dados Pessoais</h2>
            <div className="space-y-4">
              {[
                { label: "Nome completo:", field: "nomeCompleto", type: "text" },
                { label: "Data de nascimento:", field: "dataNascimento", type: "date" },
                { label: "CPF:", field: "cpf", type: "text", placeholder: "000.000.000-00", mask: "cpf" },
                { label: "E-mail:", field: "email", type: "email" },
                { label: "Telefone (com DDD):", field: "telefone", type: "tel" },
              ].map((f) => (
                <div key={f.field}>
                  <label className="block text-foreground font-medium mb-1">{f.label}</label>
                  <input
                    type={f.type}
                    value={(formData as any)[f.field]}
                    onChange={(e) => updateField(f.field, e.target.value)}
                    placeholder={f.placeholder || ""}
                    className={`w-full border rounded-lg p-3 bg-card text-foreground ${errors[f.field] ? "border-destructive" : "border-input"}`}
                  />
                  {errors[f.field] && <p className="text-destructive text-xs mt-1">{errors[f.field]}</p>}
                </div>
              ))}
            </div>
          </div>
        );
      case 6:
        return (
          <EnderecoStep formData={formData} updateField={updateField} />
        );
      case 7:
        return (
          <UnidadeMedicaStep
            cidade={formData.cidade}
            estado={formData.estado}
            cep={formData.cep}
            selected={formData.unidadeSelecionada}
            onSelect={(u) => {
              updateField("unidadeSelecionada", u.placeId);
              updateField("unidadeNome", u.name);
              updateField("unidadeEndereco", u.address);
            }}
          />
        );
      case 8:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Modelo do Atestado</h2>
            <div className="bg-accent/10 rounded-xl p-4 mb-6">
              <p className="text-foreground text-sm leading-relaxed">
                ✅ <strong>Seu atestado será emitido no modelo digital da clínica parceira de sua cidade, com QR Code válido e assinatura digital do médico</strong>, contendo todas as suas informações pessoais e os dados da unidade médica da sua cidade. Possuímos clínicas parceiras em todo o Brasil, garantindo autenticidade e aceitação nacional.
              </p>
            </div>
            <div className="flex justify-center mb-6">
              <div className="relative w-full max-w-md">
                {!modeloLoaded && (
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center bg-muted/40 rounded-xl border border-border animate-pulse"
                    style={{ aspectRatio: "576 / 800" }}
                  >
                    <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                    <span className="text-sm font-medium text-muted-foreground">Carregando modelo de atestado...</span>
                  </div>
                )}
                <img
                  src={modeloAtestadoImg}
                  alt="Modelo UNIMED - Atestado Digital"
                  className={`w-full rounded-xl shadow-lg border border-border transition-opacity duration-300 ${modeloLoaded ? "opacity-100" : "opacity-0"}`}
                  width={576}
                  height={800}
                  onLoad={() => setModeloLoaded(true)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-accent text-lg">📄</span>
              <span className="text-foreground font-semibold text-sm">Modelo Digital com QR Code Válido</span>
            </div>
            <p className="text-muted-foreground text-xs">O atestado incluirá os dados da unidade médica da sua cidade</p>
          </div>
        );
      case 9:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Confirmação dos Dados</h2>
            <p className="text-muted-foreground mb-6">Confira se todas as informações estão corretas:</p>
            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {[
                    ["Tipo de Atestado", formData.tipoAtestado],
                    ["Doença", formData.doenca],
                    ["Data de Início", formData.dataInicio],
                    ["Horário de Chegada", formData.horarioChegada],
                    ["Dias de Afastamento", formData.diasAfastamento ? `${formData.diasAfastamento} dia${Number(formData.diasAfastamento) > 1 ? "s" : ""}` : ""],
                    ["Nome", formData.nomeCompleto],
                    ["CPF", formData.cpf],
                    ["E-mail", formData.email],
                    ["Endereço", [formData.rua, formData.numero].filter(Boolean).join(", ") + (formData.bairro ? ` - ${formData.bairro}` : "") + (formData.cidade ? `, ${formData.cidade}` : "") + (formData.estado ? ` - ${formData.estado}` : "") + (formData.cep ? `, ${formData.cep}` : "")],
                    ["Modelo Escolhido", "UNIMED - Digital com QR Code"],
                  ].map(([label, value], i) => (
                    <tr key={label} className={i % 2 === 0 ? "bg-card" : "bg-muted/30"}>
                      <td className="font-bold text-foreground py-3 px-4 w-[180px] align-top border-b border-border">
                        {label}:
                      </td>
                      <td className="text-foreground py-3 px-4 border-b border-border">
                        {value || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-4 mt-8">
              <button onClick={next} className="form-nav-next flex-1">
                Os dados estão corretos
              </button>
              <button onClick={() => setStep(1)} className="form-nav-back px-8 bg-foreground/70 text-primary-foreground hover:bg-foreground/80">
                Editar
              </button>
            </div>
          </div>
        );
      case 10:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Pagamento</h2>
            <p className="text-muted-foreground mb-4">
              Você receberá o atestado em PDF por e-mail após o pagamento:
            </p>
            <div className="bg-accent/10 rounded-xl p-4">
              <p className="text-foreground text-sm">
                ✅ Atestado emitido e assinado por médico ativo, válido e aceito em todo território nacional.
              </p>
            </div>
            <button
              className="cta-button w-full mt-6 disabled:opacity-60 disabled:cursor-not-allowed"
              disabled={submitting}
              onClick={async () => {
                if (submitting) return;
                setSubmitting(true);
                const dias = formData.diasAfastamento || "1";
                const precoMap: Record<string, string> = { "1": "39.90", "2": "49.90", "3": "59.90", "4": "69.90", "5": "79.90", "6": "89.90", "7": "99.90" };
                const valorNum = precoMap[dias] || "29.90";
                const valorDisplay = valorNum.replace(".", ",");

                try {
                  // Dedupe: se o mesmo CPF + data de início já gerou um pedido
                  // nesta sessão, reaproveita (não cria outro pedido nem novo PIX).
                  // Só gera outro se a pessoa mudar a data de início.
                  const cpfDigits = (formData.cpf || "").replace(/\D/g, "");
                  const dedupeKey = `${cpfDigits}|${formData.dataInicio}`;
                  let existing: { orderId: string; key: string } | null = null;
                  try {
                    const raw = sessionStorage.getItem("last_order");
                    existing = raw ? JSON.parse(raw) : null;
                  } catch { existing = null; }

                  if (existing && existing.key === dedupeKey && existing.orderId) {
                    sessionStorage.setItem("payment_data", JSON.stringify({
                      nome: formData.nomeCompleto,
                      valor: valorDisplay,
                      orderId: existing.orderId,
                    }));
                    navigate(`/pagamento?nome=${encodeURIComponent(formData.nomeCompleto)}&valor=${valorDisplay}&orderId=${existing.orderId}`);
                    return;
                  }

                  const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
                  const orderSource = host.includes("vercel") ? "vercel" : "main";
                  const newOrderId = (typeof crypto !== "undefined" && "randomUUID" in crypto)
                    ? crypto.randomUUID()
                    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

                  // Não usamos .select() porque clientes anônimos não têm policy
                  // de SELECT em orders (proteção de PII). O id é gerado aqui.
                  const { error } = await (supabase.from("orders").insert({
                    id: newOrderId,
                    source: orderSource,
                    tipo_atestado: formData.tipoAtestado,
                    doenca: formData.doenca,
                    data_inicio: formData.dataInicio,
                    horario_chegada: formData.horarioChegada,
                    dias_afastamento: Number(dias),
                    nome_completo: formData.nomeCompleto,
                    data_nascimento: formData.dataNascimento,
                    cpf: formData.cpf,
                    email: formData.email,
                    telefone: formData.telefone,
                    cep: formData.cep,
                    estado: formData.estado,
                    cidade: formData.cidade,
                    rua: formData.rua,
                    numero: formData.numero,
                    bairro: formData.bairro,
                    complemento: formData.complemento || null,
                    unidade_nome: formData.unidadeNome,
                    unidade_place_id: formData.unidadeSelecionada,
                    unidade_endereco: formData.unidadeEndereco,
                    valor: parseFloat(valorNum),
                  }) as any);

                  if (error) throw error;

                  // Gera o atestado/PDF + QR code imediatamente, sem esperar pagamento
                  supabase.functions.invoke("generate-certificate", {
                    body: { orderId: newOrderId },
                  }).catch((e) => console.error("generate-certificate failed", e));

                  // Marca este pedido como o "último" para dedupe em reenvios
                  sessionStorage.setItem("last_order", JSON.stringify({
                    key: dedupeKey,
                    orderId: newOrderId,
                  }));
                  // Invalida cache de PIX antigo (de outro pedido) para esta sessão
                  sessionStorage.removeItem("pix_cache");

                  // Clear form session data after successful submission
                  sessionStorage.removeItem("form_step");
                  sessionStorage.removeItem("form_data");

                  // Save payment page data to sessionStorage
                  sessionStorage.setItem("payment_data", JSON.stringify({
                    nome: formData.nomeCompleto,
                    valor: valorDisplay,
                    orderId: newOrderId,
                  }));

                  navigate(`/pagamento?nome=${encodeURIComponent(formData.nomeCompleto)}&valor=${valorDisplay}&orderId=${newOrderId}`);
              } catch (err) {
                  console.error(err);
                  toast.error("Erro ao salvar pedido. Tente novamente.");
                  setSubmitting(false);
                }
              }}
            >
              {submitting ? "Gerando pagamento..." : "Finalizar Pagamento"}
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="form-step-card w-full">
        <Link to="/" className="flex justify-center mb-6">
          <img src={logoImg} alt="Justmed" className="h-14 w-14 rounded-lg" />
        </Link>

        {/* Progress bar */}
        <div className="form-progress-bar mb-2">
          <div className="form-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-center text-muted-foreground text-sm mb-6">
          Etapa {step} de {totalSteps}
        </p>

        {renderStep()}

        {/* Navigation buttons (not shown for step 9 which has custom buttons, or step 10) */}
        {step !== 9 && step !== 10 && (
          <div className="flex gap-3 mt-8">
            {step > 1 && (
              <button onClick={back} className="form-nav-back">
                Voltar
              </button>
            )}
            <button
              onClick={next}
              disabled={!isStepComplete}
              className={`flex-1 rounded-xl py-3 px-6 font-bold text-primary-foreground transition-all ${isStepComplete ? "bg-primary hover:bg-primary/90 cursor-pointer" : "bg-muted-foreground/40 cursor-not-allowed opacity-60"}`}
            >
              Próximo
            </button>
          </div>
        )}
        {step === 10 && (
          <button onClick={back} className="form-nav-back w-full mt-3">
            Voltar
          </button>
        )}
      </div>
    </div>
  );
};

export default Formulario;
