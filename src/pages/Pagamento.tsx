import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Copy,
  Download,
  CheckCircle,
  Loader2,
  Upload,
  FileCheck,
  ShieldCheck,
  XCircle,
  AlertTriangle,
  Bell,
  Lock,
  MessageCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import logoHeader from "@/assets/logo_header_new.png";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generatePixPayload } from "@/lib/pix-payload";

const STATIC_PIX_KEY = "75d90cdb-5452-4033-9aef-55095f829990";

const EXPIRATION_MINUTES = 15;

const Pagamento = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const savedPayment = useMemo(() => {
    try {
      const saved = sessionStorage.getItem("payment_data");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, []);

  const nome = searchParams.get("nome") || savedPayment?.nome || "Cliente";
  const valor = searchParams.get("valor") || savedPayment?.valor || "29,90";
  const orderId = searchParams.get("orderId") || savedPayment?.orderId || "";

  const [copied, setCopied] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [polling, setPolling] = useState(true);
  const [showNotice, setShowNotice] = useState(true);

  // FreePay state
  const [pixLoading, setPixLoading] = useState(true);
  const [pixError, setPixError] = useState("");
  const [pixCopyPaste, setPixCopyPaste] = useState("");
  const [pixQrCodeBase64, setPixQrCodeBase64] = useState("");

  // Countdown
  const [secondsLeft, setSecondsLeft] = useState(EXPIRATION_MINUTES * 60);

  // Receipt upload state
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptFileName, setReceiptFileName] = useState("");
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [receiptRejected, setReceiptRejected] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [analyzingReceipt, setAnalyzingReceipt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Countdown ticker
  useEffect(() => {
    if (paymentConfirmed) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [paymentConfirmed]);

  const expiraEm = useMemo(() => {
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [secondsLeft]);

  // Generate static PIX payload locally using configured key
  useEffect(() => {
    const generateStaticPix = async () => {
      try {
        setPixLoading(true);
        setPixError("");

        // Fetch merchant info from app_settings (optional)
        let merchantName = "DocMed Online";
        let merchantCity = "SAO PAULO";
        try {
          const { data } = await supabase
            .from("app_settings")
            .select("key, value")
            .in("key", ["merchant_name", "merchant_city"]);
          if (data) {
            (data as any[]).forEach((row: any) => {
              if (row.key === "merchant_name" && row.value) merchantName = row.value;
              if (row.key === "merchant_city" && row.value) merchantCity = row.value;
            });
          }
        } catch (e) {
          console.warn("Could not fetch merchant info, using defaults", e);
        }

        const valorNum = parseFloat(String(valor).replace(",", "."));

        const payload = generatePixPayload({
          pixKey: STATIC_PIX_KEY,
          merchantName,
          merchantCity,
          amount: Number.isFinite(valorNum) && valorNum > 0 ? valorNum : undefined,
        });

        setPixCopyPaste(payload);
        setPixQrCodeBase64("");
      } catch (err) {
        console.error("PIX generation error:", err);
        setPixError("Erro ao gerar o código PIX. Tente novamente.");
      } finally {
        setPixLoading(false);
      }
    };

    generateStaticPix();
  }, [orderId, valor]);

  // Poll order status
  const checkOrderStatus = useCallback(async () => {
    if (!orderId || pdfUrl) return;
    try {
      const { data, error } = await supabase.functions.invoke("check-payment", {
        body: { orderId },
      });
      if (error) {
        console.error("Check payment error:", error);
        return;
      }
      if (data?.paid) {
        if (!paymentConfirmed) {
          setPaymentConfirmed(true);
          setGeneratingPdf(true);
        }
        if (data.pdf_url) {
          setPdfUrl(data.pdf_url);
          setPolling(false);
          setGeneratingPdf(false);
        }
      }
    } catch (err) {
      console.error("Polling error:", err);
    }
  }, [orderId, paymentConfirmed, pdfUrl]);

  useEffect(() => {
    if (!polling || !orderId) return;
    checkOrderStatus();
    const interval = setInterval(checkOrderStatus, 2000);
    return () => clearInterval(interval);
  }, [polling, orderId, checkOrderStatus]);

  // Realtime
  useEffect(() => {
    if (!orderId) return;
    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload: any) => {
          const newStatus = payload.new?.status;
          const newPdfUrl = payload.new?.pdf_url;
          if (newStatus === "paid" || newStatus === "approved" || newStatus === "completed") {
            setPaymentConfirmed(true);
            if (newPdfUrl) {
              setPdfUrl(newPdfUrl);
              setPolling(false);
              setGeneratingPdf(false);
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  // Redirect to thank-you page
  useEffect(() => {
    if (!paymentConfirmed || !orderId) return;
    const params = new URLSearchParams({ orderId, nome });
    navigate(`/obrigado?${params.toString()}`, { replace: true });
  }, [paymentConfirmed, orderId, nome, navigate]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pixCopyPaste);
      setCopied(true);
      toast({ title: "Pix Copia e Cola copiado!", description: "Cole no app do seu banco." });
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast({ title: "Erro ao copiar", description: "Tente copiar manualmente.", variant: "destructive" });
    }
  };

  // Receipt upload
  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !orderId) return;

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({ title: "Arquivo muito grande", description: "O tamanho máximo é 10MB.", variant: "destructive" });
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: "Formato inválido", description: "Envie uma imagem (JPG, PNG) ou PDF.", variant: "destructive" });
      return;
    }

    setReceiptUploading(true);
    setReceiptRejected(false);
    setRejectionReason("");

    try {
      const ext = file.name.split(".").pop() || "jpg";
      const fileName = `comprovante_${orderId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(fileName, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from("receipts").getPublicUrl(fileName);

      await supabase.from("orders").update({ receipt_url: urlData.publicUrl }).eq("id", orderId);

      setReceiptUploaded(true);
      setReceiptFileName(file.name);
      setAnalyzingReceipt(true);

      toast({ title: "Comprovante enviado!", description: "Analisando automaticamente..." });

      const { data: analysisData, error: analysisError } = await supabase.functions.invoke("analyze-receipt", {
        body: { orderId, receiptUrl: urlData.publicUrl },
      });

      setAnalyzingReceipt(false);

      if (analysisError) {
        toast({ title: "Comprovante recebido", description: "Aguarde aprovação manual." });
        return;
      }

      if (analysisData?.rejected) {
        setReceiptRejected(true);
        setRejectionReason(analysisData.reason || "Comprovante inválido.");
        setReceiptUploaded(false);
        toast({ title: "Comprovante rejeitado", description: analysisData.reason, variant: "destructive" });
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      if (analysisData?.approved) {
        setPaymentConfirmed(true);
        setGeneratingPdf(true);
        toast({ title: "Pagamento confirmado!", description: "Seu atestado está sendo gerado..." });
      } else {
        toast({ title: "Comprovante recebido", description: analysisData?.reason || "Aguarde aprovação manual." });
      }
    } catch (err) {
      console.error("Upload error:", err);
      toast({ title: "Erro ao enviar comprovante", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setReceiptUploading(false);
    }
  };

  // Detect site origin for notice modal
  const siteHost = "justmed.online";

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Header */}
      <header className="bg-background border-b-2 border-primary/80">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-center">
          <img src={logoHeader} alt="DocMed Online" className="h-9 object-contain" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-6">
        {/* Status pill */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl py-3 px-4 mb-6 flex items-center justify-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
          </span>
          <span className="font-semibold text-amber-900 text-sm">Aguardando pagamento ..</span>
        </div>

        {/* Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground tracking-tight">
            Pagamento via PIX
          </h1>
          <p className="text-muted-foreground text-sm mt-1">DocMed Atestados Online</p>
        </div>

        {/* Main card */}
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          {/* Valor + Expira */}
          <div className="p-6 text-center border-b border-border">
            <p className="text-muted-foreground text-sm font-medium">Valor total</p>
            <p className="text-4xl md:text-5xl font-extrabold text-foreground mt-1 tabular-nums">
              R$ {valor}
            </p>
            <p className="text-muted-foreground text-xs mt-2 tabular-nums">
              Expira em <span className="font-semibold text-foreground">{expiraEm}</span>
            </p>
          </div>

          {/* Como pagar */}
          <div className="p-6 border-b border-border">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Copy className="w-4 h-4 text-emerald-700" />
              </div>
              <h2 className="font-bold text-foreground">Como pagar</h2>
            </div>
            <ol className="space-y-3">
              {[
                <>Clique no botão verde <strong>"Copiar"</strong> ao lado do código PIX abaixo.</>,
                <><strong>Abra o aplicativo do seu banco</strong> e selecione a opção <strong>PIX → Copia e Cola</strong>.</>,
                <><strong>Cole o código copiado</strong> e <strong>confirme o pagamento</strong>.</>,
              ].map((txt, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full border-2 border-emerald-500 text-emerald-700 text-xs font-bold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-foreground leading-relaxed">{txt}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* Código PIX */}
          <div className="p-6 border-b border-border">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-emerald-700" fill="currentColor">
                  <path d="M12 2 4 6v6c0 5 3.5 9 8 10 4.5-1 8-5 8-10V6l-8-4z" />
                </svg>
              </div>
              <h3 className="font-bold text-foreground text-sm">Código PIX Copia e Cola</h3>
            </div>

            <div className="flex items-stretch gap-0 rounded-lg overflow-hidden border border-border bg-background">
              <div className="flex-1 px-3 py-2.5 text-xs text-muted-foreground font-mono truncate flex items-center min-w-0">
                {pixLoading ? "Gerando código PIX..." : pixError ? pixError : pixCopyPaste || "—"}
              </div>
              <button
                onClick={handleCopy}
                disabled={!pixCopyPaste}
                className="flex items-center gap-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Copy className="w-4 h-4" />
                {copied ? "Copiado!" : "Copiar"}
              </button>
            </div>

            {/* QR */}
            <p className="text-center text-sm text-muted-foreground mt-6 mb-3">
              Ou escaneie o QR Code com o app do seu banco:
            </p>
            <div className="flex justify-center">
              <div className="bg-white p-3 rounded-xl border border-border inline-block">
                {pixLoading ? (
                  <div className="w-48 h-48 flex items-center justify-center">
                    <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" />
                  </div>
                ) : pixQrCodeBase64 ? (
                  <img
                    src={
                      pixQrCodeBase64.startsWith("data:")
                        ? pixQrCodeBase64
                        : `data:image/png;base64,${pixQrCodeBase64}`
                    }
                    alt="QR Code PIX"
                    className="w-48 h-48"
                  />
                ) : pixCopyPaste ? (
                  <QRCodeSVG value={pixCopyPaste} size={192} level="M" includeMargin={false} />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-xs text-muted-foreground text-center px-2">
                    QR indisponível
                  </div>
                )}
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground mt-2">QR Code PIX</p>
          </div>

          {/* Alerta amarelo */}
          <div className="m-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
            </div>
            <p className="text-sm text-amber-900 leading-relaxed">
              Seu banco pode exibir um alerta ao pagar.{" "}
              <button className="font-semibold underline">Saiba mais</button>
            </p>
          </div>

          {/* WhatsApp link */}
          <div className="px-6 pb-6 text-center">
            <a
              href={`https://api.whatsapp.com/send/?phone=5599984899640&text=${encodeURIComponent(
                `Olá, preciso de ajuda com o pagamento.\n\nPedido: ${orderId}\nNome: ${nome}`,
              )}&type=phone_number&app_absent=0`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm hover:underline"
            >
              <MessageCircle className="w-4 h-4" />
              Precisa de ajuda? Fale conosco
            </a>
          </div>
        </div>

        {/* Receipt upload — opcional, fica abaixo */}
        {!paymentConfirmed && (
          <div className="mt-6 bg-card border border-border rounded-2xl overflow-hidden">
            <div className="bg-primary/95 px-5 py-3 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary-foreground" />
              <span className="text-primary-foreground font-semibold text-sm">
                Já pagou? Envie o comprovante para confirmação imediata
              </span>
            </div>
            <div className="p-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleReceiptUpload}
                className="hidden"
              />

              {receiptRejected && (
                <div className="w-full border-2 border-destructive/40 bg-destructive/5 rounded-xl p-4 mb-4 flex items-start gap-3">
                  <XCircle className="w-7 h-7 text-destructive flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Comprovante Rejeitado</p>
                    <p className="text-xs text-muted-foreground mt-1">{rejectionReason}</p>
                    <p className="text-xs text-destructive font-medium mt-2">
                      Envie um novo comprovante após realizar o pagamento.
                    </p>
                  </div>
                </div>
              )}

              {!receiptUploaded ? (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={receiptUploading}
                  className="w-full border-2 border-dashed border-primary/40 hover:border-primary rounded-xl p-5 transition-all hover:bg-primary/5 group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {receiptUploading ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-8 h-8 text-primary animate-spin" />
                      <span className="text-sm font-medium text-foreground">Enviando...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center transition-colors">
                        <Upload className="w-6 h-6 text-primary" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        Enviar comprovante de pagamento
                      </span>
                      <span className="text-xs text-muted-foreground">
                        JPG, PNG ou PDF (máx. 10MB)
                      </span>
                    </div>
                  )}
                </button>
              ) : analyzingReceipt ? (
                <div className="w-full border-2 border-primary/40 bg-primary/5 rounded-xl p-4 flex items-center gap-3">
                  <Loader2 className="w-7 h-7 text-primary animate-spin flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Analisando comprovante...</p>
                    <p className="text-xs text-muted-foreground">Verificando o pagamento</p>
                  </div>
                </div>
              ) : (
                <div className="w-full border-2 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-4 flex items-center gap-3">
                  <FileCheck className="w-7 h-7 text-emerald-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Comprovante enviado!</p>
                    <p className="text-xs text-muted-foreground truncate">{receiptFileName}</p>
                  </div>
                  <CheckCircle className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Payment confirmed */}
        {paymentConfirmed && pdfUrl && (
          <div className="mt-6 border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl p-6 text-center">
            <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-5">Seu atestado está pronto:</p>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 py-3 px-6 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors"
            >
              <Download className="w-5 h-5" />
              Baixar Atestado em PDF
            </a>
          </div>
        )}
        {paymentConfirmed && !pdfUrl && (
          <div className="mt-6 border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20 rounded-2xl p-6 text-center">
            <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-3">Gerando seu atestado, aguarde...</p>
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-background py-4 px-4">
        <div className="max-w-2xl mx-auto flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>
            Pagamento seguro — DocMed Serviços Médicos © {new Date().getFullYear()}
          </span>
        </div>
      </footer>

      {/* Comunicado modal */}
      {showNotice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-[#0a3d2e] border-4 border-amber-400 rounded-2xl max-w-sm w-full p-7 text-center shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-amber-400/20 flex items-center justify-center mx-auto mb-3">
              <Bell className="w-7 h-7 text-amber-400" />
            </div>
            <h2 className="text-white text-2xl font-extrabold tracking-wide mb-3">COMUNICADO</h2>
            <p className="text-white/90 text-sm leading-relaxed mb-2">
              Cuidado com sites falsos.
              <br />
              Este é o nosso site oficial.
            </p>
            <div className="my-4 flex justify-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 4 C 5 8, 5 14, 9 18" />
                <polyline points="9 18 14 18" />
                <polyline points="11 15 14 18 11 21" />
              </svg>
            </div>
            <p className="text-white font-bold text-lg mb-5">{siteHost}</p>
            <button
              onClick={() => setShowNotice(false)}
              className="w-full bg-white text-[#0a3d2e] font-bold py-3 rounded-lg hover:bg-white/90 transition-colors"
            >
              Entendi, continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Pagamento;
