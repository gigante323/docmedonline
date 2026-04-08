import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, QrCode, Smartphone, HelpCircle, Download, CheckCircle, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import pixLogo from "@/assets/pix.svg";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const Pagamento = () => {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  // Restore from sessionStorage if URL params are missing (page refresh)
  const savedPayment = useMemo(() => {
    try {
      const saved = sessionStorage.getItem("payment_data");
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  }, []);

  const nome = searchParams.get("nome") || savedPayment?.nome || "Cliente";
  const valor = searchParams.get("valor") || savedPayment?.valor || "29,90";
  const orderId = searchParams.get("orderId") || savedPayment?.orderId || "";
  const paymentDataParam = searchParams.get("paymentData") || "";
  const [copied, setCopied] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [polling, setPolling] = useState(true);

  // Parse FreePay payment data — from URL or sessionStorage
  const paymentData = useMemo(() => {
    try {
      if (paymentDataParam) return JSON.parse(decodeURIComponent(paymentDataParam));
    } catch { /* ignore */ }
    return savedPayment?.paymentData || null;
  }, [paymentDataParam, savedPayment]);

  // Extract PIX QR code from FreePay response: data.pix.qr_code contains the EMV payload
  const pixQrCode = paymentData?.data?.pix?.qr_code || paymentData?.pix?.qr_code || "";
  const pixCopyPaste = pixQrCode;

  const vencimento = useMemo(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    const dia = String(now.getDate()).padStart(2, "0");
    const mes = String(now.getMonth() + 1).padStart(2, "0");
    const hora = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    return `${dia}/${mes} às ${hora}h${min}`;
  }, []);

  // Poll order status for automatic payment confirmation
  const checkOrderStatus = useCallback(async () => {
    if (!orderId) return;
    // Keep polling until we have the pdf_url
    if (pdfUrl) return;
    
    const { data } = await supabase
      .from("orders")
      .select("status, pdf_url")
      .eq("id", orderId)
      .single();

    if (data?.status === "paid" || data?.status === "approved" || data?.status === "completed") {
      if (!paymentConfirmed) {
        setPaymentConfirmed(true);
        toast({ title: "Pagamento confirmado!", description: "Seu atestado está sendo gerado..." });
      }
      if (data.pdf_url) {
        setPdfUrl(data.pdf_url);
        setPolling(false);
        toast({ title: "Atestado pronto!", description: "Clique para baixar seu atestado." });
      }
    }
  }, [orderId, paymentConfirmed, pdfUrl, toast]);

  useEffect(() => {
    if (!polling || !orderId) return;
    const interval = setInterval(checkOrderStatus, 3000);
    return () => clearInterval(interval);
  }, [polling, orderId, checkOrderStatus]);

  // Also listen via realtime
  useEffect(() => {
    if (!orderId) return;
    const channel = supabase
      .channel(`order-${orderId}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        filter: `id=eq.${orderId}`,
      }, (payload: any) => {
        const newStatus = payload.new?.status;
        if (newStatus === "paid" || newStatus === "approved" || newStatus === "completed") {
          setPaymentConfirmed(true);
          if (payload.new?.pdf_url) {
            setPdfUrl(payload.new.pdf_url);
            setPolling(false);
          }
          toast({ title: "Pagamento confirmado!", description: "Seu atestado está pronto para download." });
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [orderId, toast]);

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

  return (
    <div className="min-h-screen bg-background">
      {/* Top banner */}
      <div className="bg-primary py-4 text-center">
        <p className="text-primary-foreground font-bold text-sm md:text-base tracking-wide">
          ATESTADO MÉDICO GERADO COM SUCESSO!
        </p>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Código Pix gerado!
          </h1>
          <div className="flex items-center justify-center gap-2 mt-3">
            <span className="text-muted-foreground text-sm font-medium">Pagamento Seguro via</span>
            <img src={pixLogo} alt="Pix" className="inline-block h-7" />
          </div>
        </div>

        <p className="text-center text-muted-foreground mb-8 leading-relaxed">
          Pronto, <strong className="text-foreground">{nome}</strong>! Seu Atestado Médico já está pronto! Efetue o pagamento com os dados abaixo:
        </p>

        {/* Valor / Vencimento */}
        <div className="border border-border rounded-xl overflow-hidden mb-6">
          <div className="grid grid-cols-2 divide-x divide-border">
            <div className="text-center py-5">
              <p className="text-muted-foreground text-sm mb-1">Valor</p>
              <p className="text-foreground text-xl font-bold">R$ {valor}</p>
            </div>
            <div className="text-center py-5">
              <p className="text-muted-foreground text-sm mb-1">Vencimento</p>
              <p className="text-foreground text-xl font-bold">{vencimento}</p>
            </div>
          </div>

          {/* Pague com Pix */}
          <div className="border-t border-border p-6 text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">Pague com Pix</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Use o app de seu banco ou carteira digital para escanear o código QR abaixo:
            </p>

            {/* QR Code */}
            <div className="flex justify-center mb-6">
              <div className="bg-white p-4 rounded-xl inline-block">
                {pixQrCode ? (
                  <QRCodeSVG value={pixQrCode} size={224} level="M" includeMargin={false} />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                )}
              </div>
            </div>

            {/* Pix Copia e Cola */}
            {pixCopyPaste && (
              <div className="mb-4">
                <p className="text-muted-foreground text-xs mb-2">Pix Copia e Cola:</p>
                <div className="bg-muted rounded-lg p-3 text-xs text-foreground break-all font-mono max-h-20 overflow-y-auto">
                  {pixCopyPaste}
                </div>
              </div>
            )}

            <button
              onClick={handleCopy}
              disabled={!pixCopyPaste}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-bold text-sm tracking-wide hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Copy className="w-4 h-4" />
              {copied ? "✓ COPIADO!" : "COPIAR PIX COPIA E COLA"}
            </button>

            {!paymentConfirmed && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg py-3 px-4 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                <span className="text-amber-700 font-medium text-sm">Aguardando confirmação do pagamento...</span>
              </div>
            )}
          </div>
        </div>

        {/* Download Section */}
        {paymentConfirmed && pdfUrl && (
          <div className="border-2 border-green-500 bg-green-50 dark:bg-green-950/20 rounded-xl p-6 mb-6 text-center">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-6">
              Seu atestado médico está pronto. Clique abaixo para baixar:
            </p>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 py-4 px-8 rounded-xl bg-accent text-accent-foreground font-bold text-base hover:opacity-90 transition-opacity shadow-lg"
            >
              <Download className="w-6 h-6" />
              Baixar Atestado em PDF
            </a>
          </div>
        )}

        {paymentConfirmed && !pdfUrl && (
          <div className="border-2 border-green-500 bg-green-50 dark:bg-green-950/20 rounded-xl p-6 mb-6 text-center">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-4">
              Seu atestado está sendo gerado. Aguarde alguns instantes...
            </p>
            <Loader2 className="w-6 h-6 animate-spin text-green-600 mx-auto" />
          </div>
        )}

        {/* Como pagar com Pix */}
        <div className="border border-border rounded-xl p-6 mb-6">
          <h3 className="text-lg font-bold text-foreground mb-5">Como pagar com Pix</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <Copy className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Copie o código Pix acima e cole no app do seu banco ou carteira digital.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <QrCode className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Utilize o app de seu banco ou carteira digital para escanear o código QR gerado.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <Smartphone className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                O pagamento é confirmado automaticamente em segundos.
              </p>
            </div>
          </div>
        </div>

        {/* Importante saber */}
        <div className="border border-border rounded-xl p-6">
          <h3 className="text-lg font-bold text-foreground mb-3">Importante saber</h3>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
              <HelpCircle className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Acompanhe gratuitamente seus pagamentos e reembolsos acessando a central de atendimento{" "}
              <a
                href="https://api.whatsapp.com/send/?phone=5541988066631&text&type=phone_number&app_absent=0"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:opacity-80"
              >
                ajuda.medicinaonline.com
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* WhatsApp Floating Button */}
      <a
        href="https://api.whatsapp.com/send/?phone=5599984899640&text=Ol%C3%A1%2C%20preciso%20de%20suporte&type=phone_number&app_absent=0"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-[#25D366] hover:bg-[#1ebe57] text-white rounded-full p-4 shadow-lg transition-all hover:scale-110 flex items-center gap-2 group"
        aria-label="Suporte via WhatsApp"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        <span className="max-w-0 overflow-hidden group-hover:max-w-[140px] transition-all duration-300 whitespace-nowrap text-sm font-semibold">
          Suporte Online
        </span>
      </a>
    </div>
  );
};

export default Pagamento;
