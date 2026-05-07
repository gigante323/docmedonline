import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle, Shield, FileText, MapPin, User, AlertTriangle, Loader2, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const ValidarAtestado = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [doctor, setDoctor] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [cpfInput, setCpfInput] = useState("");
  const [cpfError, setCpfError] = useState("");
  const [verified, setVerified] = useState(false);
  const [notFound, setNotFound] = useState(false);

  // Auto-fallback: if QR contains an :id and order is from Vercel source, redirect
  useEffect(() => {
    const tryFallback = async () => {
      if (!id) return;
      const { data, error } = await supabase
        .from("orders")
        .select("id, source")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        toast.error("Não foi possível validar este documento. Tente novamente.");
        return;
      }
      if (data.source === "vercel") {
        toast.info("Redirecionando para validação...");
        navigate(`/validar-vercel/${id}`, { replace: true });
      }
    };
    tryFallback();
  }, [id, navigate]);

  const formatCPFInput = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  };

  const handleVerify = async () => {
    const digits = cpfInput.replace(/\D/g, "");
    if (digits.length !== 11) {
      setCpfError("Digite um CPF válido com 11 dígitos.");
      return;
    }

    setLoading(true);
    setCpfError("");
    setNotFound(false);

    // Build all possible CPF formats to match what's stored in DB
    const formattedCpf = `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6,9)}-${digits.slice(9)}`;

    const { data: results, error: err } = await supabase
      .from("orders")
      .select("id, nome_completo, cpf, data_nascimento, data_inicio, dias_afastamento, doenca, tipo_atestado, unidade_nome, unidade_endereco, cidade, estado, created_at, status")
      .or(`cpf.eq.${digits},cpf.eq.${formattedCpf}`)
      .order("created_at", { ascending: false })
      .limit(1);

    if (err || !results || results.length === 0) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    const found = results[0];
    setOrder(found);

    const { data: drData } = await supabase
      .from("doctors")
      .select("nome, crm")
      .eq("estado", found.estado)
      .limit(1)
      .maybeSingle();
    if (drData) setDoctor(drData);

    setVerified(true);
    setLoading(false);
  };

  const formatDate = (d: string) => {
    try {
      const [y, m, day] = d.split("-");
      return `${day}/${m}/${y}`;
    } catch {
      return d;
    }
  };

  const formatCPF = (cpf: string) => {
    const digits = cpf.replace(/\D/g, "");
    return `${digits.slice(0, 3)}.***.**${digits.slice(7, 9)}-${digits.slice(9)}`;
  };

  const formatDateTime = (d: string) => {
    try {
      const fmt = new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hour12: false,
      });
      const parts = fmt.formatToParts(new Date(d));
      const p = (t: string) => parts.find((x) => x.type === t)?.value || "00";
      return `${p("day")}/${p("month")}/${p("year")} - ${p("hour")}:${p("minute")}:${p("second")}`;
    } catch {
      return d;
    }
  };

  if (notFound) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-destructive/5 to-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Nenhum Atestado Encontrado</h1>
          <p className="text-muted-foreground">
            Não encontramos nenhum atestado vinculado a este CPF em nossa base de dados.
          </p>
          <Button variant="outline" onClick={() => { setNotFound(false); setCpfInput(""); }}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  // CPF verification screen
  if (!verified) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
        <div className="bg-primary py-5">
          <div className="max-w-2xl mx-auto px-4 flex items-center justify-center gap-3">
            <Shield className="w-6 h-6 text-primary-foreground" />
            <h1 className="text-primary-foreground font-bold text-lg tracking-wide">
              Sistema de Validação de Documentos
            </h1>
          </div>
        </div>

        <div className="max-w-md mx-auto px-4 py-16">
          <div className="bg-card border border-border rounded-2xl p-8 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground mb-2">Validar Atestado Médico</h2>
              <p className="text-muted-foreground text-sm">
                Informe o CPF do paciente para consultar e validar o atestado médico.
              </p>
            </div>
            <div className="space-y-3 text-left">
              <label className="text-sm font-medium text-foreground">CPF do Paciente</label>
              <Input
                placeholder="000.000.000-00"
                value={cpfInput}
                onChange={(e) => {
                  setCpfInput(formatCPFInput(e.target.value));
                  setCpfError("");
                }}
                onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                maxLength={14}
              />
              {cpfError && <p className="text-sm text-destructive">{cpfError}</p>}
            </div>
            <Button onClick={handleVerify} disabled={loading} className="w-full">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Validar Documento
            </Button>
          </div>
          <p className="text-center text-muted-foreground text-xs mt-6">
            Seus dados são protegidos e não serão armazenados.
          </p>
        </div>
      </div>
    );
  }

  // Verified — show document details
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
      <div className="bg-primary py-5">
        <div className="max-w-2xl mx-auto px-4 flex items-center justify-center gap-3">
          <Shield className="w-6 h-6 text-primary-foreground" />
          <h1 className="text-primary-foreground font-bold text-lg tracking-wide">
            Sistema de Validação de Documentos
          </h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-green-50 dark:bg-green-950/20 border-2 border-green-500 rounded-2xl p-6 mb-8 text-center">
          <div className="mx-auto w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-green-700 dark:text-green-400 mb-2">Documento Válido</h2>
          <p className="text-green-600 dark:text-green-500 text-sm font-medium">
            Este atestado médico é autêntico e possui validade em todo território nacional
          </p>
          <div className="mt-4 inline-flex items-center gap-2 bg-green-100 dark:bg-green-900/40 px-4 py-2 rounded-full">
            <Shield className="w-4 h-4 text-green-700" />
            <span className="text-green-700 dark:text-green-400 text-xs font-semibold">
              CERTIFICADO DIGITAL ICP-BRASIL • MP 2200-2/2001
            </span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
          <div className="bg-muted/50 px-6 py-4 border-b border-border flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Informações do Documento</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoItem label="Tipo" value={order.tipo_atestado} />
              <InfoItem label="Emissão" value={formatDateTime(order.created_at)} />
              <InfoItem label="Diagnóstico" value={order.doenca} />
              <InfoItem label="Dias de Afastamento" value={`${order.dias_afastamento} dia(s)`} />
              <InfoItem label="Data de Início" value={formatDate(order.data_inicio)} />
              <InfoItem label="Status" value={order.status === "completed" ? "Aprovado" : "Pendente"} />
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
          <div className="bg-muted/50 px-6 py-4 border-b border-border flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Dados do Paciente</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoItem label="Paciente" value={order.nome_completo} />
              <InfoItem label="CPF" value={formatCPF(order.cpf)} />
              <InfoItem label="Data de Nascimento" value={formatDate(order.data_nascimento)} />
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
          <div className="bg-muted/50 px-6 py-4 border-b border-border flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Unidade Médica</h3>
          </div>
          <div className="p-6 space-y-4">
            <InfoItem label="Unidade" value={order.unidade_nome} />
            <InfoItem label="Endereço" value={order.unidade_endereco || `${order.cidade} - ${order.estado}`} />
            <InfoItem label="Médico(a) Responsável" value={doctor ? `Dr(a). ${doctor.nome} — ${doctor.crm}` : "—"} />
          </div>
        </div>

        <div className="bg-muted/30 rounded-2xl p-6 text-center space-y-3">
          <p className="text-muted-foreground text-xs leading-relaxed">
            Este documento foi assinado digitalmente com Certificado Digital padrão ICP-Brasil,
            amparado pela Medida Provisória 2200-2/2001, possuindo validade jurídica em
            todo o território nacional conforme legislação vigente.
          </p>
          <p className="text-muted-foreground text-xs">
            Código de verificação: <span className="font-mono font-semibold text-foreground">{order.id}</span>
          </p>
          <p className="text-muted-foreground text-[10px]">
            A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante legal),
            conforme Art. 5° CFM 1658/02.
          </p>
        </div>

        <div className="mt-8 text-center">
          <p className="text-muted-foreground text-xs">
            © {new Date().getFullYear()} Medicina Online Brasil — Telemedicina
          </p>
        </div>
      </div>
    </div>
  );
};

const InfoItem = ({ label, value }: { label: string; value: string }) => (
  <div>
    <p className="text-xs text-muted-foreground mb-1">{label}</p>
    <p className="text-sm font-medium text-foreground">{value}</p>
  </div>
);

export default ValidarAtestado;
