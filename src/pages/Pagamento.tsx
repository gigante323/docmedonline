import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, QrCode, Smartphone, HelpCircle, Download, CheckCircle, Loader2, Upload, FileCheck, ShieldCheck, XCircle, AlertTriangle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import pixLogo from "@/assets/pix.svg";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generatePixPayload } from "@/lib/pix-payload";

const Pagamento = () => {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const savedPayment = useMemo(() => {
    try {
      const saved = sessionStorage.getItem("payment_data");
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  }, []);

  const nome = searchParams.get("nome") || savedPayment?.nome || "Cliente";
  const valor = searchParams.get("valor") || savedPayment?.valor || "29,90";
  const orderId = searchParams.get("orderId") || savedPayment?.orderId || "";
  const [copied, setCopied] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [polling, setPolling] = useState(true);

  // FreePay state
  const [pixLoading, setPixLoading] = useState(true);
  const [pixError, setPixError] = useState("");
  const [pixCopyPaste, setPixCopyPaste] = useState("");
  const [pixQrCodeBase64, setPixQrCodeBase64] = useState("");

  // Receipt upload state
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptFileName, setReceiptFileName] = useState("");
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [receiptRejected, setReceiptRejected] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [analyzingReceipt, setAnalyzingReceipt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Call FreePay create-payment on mount
  useEffect(() => {
    if (!orderId) {
      setPixLoading(false);
      return;
    }

    const createPayment = async () => {
      try {
        setPixLoading(true);
        setPixError("");

        const { data, error } = await supabase.functions.invoke("create-payment", {
          body: { orderId },
        });

        if (error) {
          console.error("FreePay error:", error);
          setPixError("Erro ao gerar pagamento. Tente recarregar a página.");
          return;
        }

        console.log("FreePay response:", data);

        const pixData =
          data?.data?.pix ||
          data?.pix ||
          data?.transaction?.pix ||
          data;

        const rawQr =
          pixData?.qr_code ||
          pixData?.qrcode ||
          pixData?.qr_code_text ||
          pixData?.emv ||
          pixData?.copy_and_paste ||
          pixData?.pix_copy_paste ||
          "";

        // Detecta se é texto EMV (começa com "00020") ou base64 de imagem
        const isEmv = typeof rawQr === "string" && rawQr.startsWith("00020");
        const base64Img = pixData?.qr_code_base64 || (!isEmv ? rawQr : "");
        const copyPaste = isEmv ? rawQr : (pixData?.copy_and_paste || pixData?.pix_copy_paste || pixData?.emv || "");

        if (copyPaste) setPixCopyPaste(copyPaste);
        if (base64Img) setPixQrCodeBase64(base64Img);

        if (!copyPaste && !base64Img) {
          console.warn("Could not extract PIX data from FreePay response:", data);
          setPixError("Dados do PIX não encontrados na resposta do gateway.");
        }
      } catch (err) {
        console.error("Error creating payment:", err);
        setPixError("Erro ao conectar com o gateway de pagamento.");
      } finally {
        setPixLoading(false);
      }
    };

    createPayment();
  }, [orderId]);

  const vencimento = useMemo(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    const dia = String(now.getDate()).padStart(2, "0");
    const mes = String(now.getMonth() + 1).padStart(2, "0");
    const hora = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    return `${dia}/${mes} às ${hora}h${min}`;
  }, []);

  // Poll order status via check-payment edge function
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
    // Check immediately on mount
    checkOrderStatus();
    const interval = setInterval(checkOrderStatus, 2000);
    return () => clearInterval(interval);
  }, [polling, orderId, checkOrderStatus]);

  // Realtime listener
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
        const newPdfUrl = payload.new?.pdf_url;
        if (newStatus === "paid" || newStatus === "approved" || newStatus === "completed") {
          setPaymentConfirmed(true);
          if (newPdfUrl) {
            setPdfUrl(newPdfUrl);
            setPolling(false);
            setGeneratingPdf(false);
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [orderId]);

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

  // Handle receipt upload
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

      const { data: urlData } = supabase.storage
        .from("receipts")
        .getPublicUrl(fileName);

      // Save receipt URL
      await supabase
        .from("orders")
        .update({ receipt_url: urlData.publicUrl })
        .eq("id", orderId);

      setReceiptUploaded(true);
      setReceiptFileName(file.name);
      setAnalyzingReceipt(true);

      toast({ title: "Comprovante enviado!", description: "Analisando o comprovante automaticamente..." });

      // Call analyze-receipt edge function
      const { data: analysisData, error: analysisError } = await supabase.functions.invoke("analyze-receipt", {
        body: { orderId, receiptUrl: urlData.publicUrl },
      });

      setAnalyzingReceipt(false);

      if (analysisError) {
        console.error("Analysis error:", analysisError);
        toast({ title: "Comprovante recebido", description: "Aguarde aprovação manual." });
        return;
      }

      if (analysisData?.rejected) {
        setReceiptRejected(true);
        setRejectionReason(analysisData.reason || "Comprovante inválido.");
        setReceiptUploaded(false);
        toast({ title: "Comprovante rejeitado", description: analysisData.reason, variant: "destructive" });
        // Reset file input for re-upload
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

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary py-4 text-center">
        <p className="text-primary-foreground font-bold text-sm md:text-base tracking-wide">
          ATESTADO MÉDICO GERADO COM SUCESSO!
        </p>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Código Pix gerado!</h1>
          <div className="flex items-center justify-center gap-2 mt-3">
            <span className="text-muted-foreground text-sm font-medium">Pagamento Seguro via</span>
            <img src={pixLogo} alt="Pix" className="inline-block h-7" />
          </div>
        </div>

        <p className="text-center text-muted-foreground mb-8 leading-relaxed">
          Pronto, <strong className="text-foreground">{nome}</strong>! Seu Atestado Médico já está pronto! Efetue o pagamento com os dados abaixo:
        </p>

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

          <div className="border-t border-border p-6 text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">Pague com Pix</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Use o app de seu banco ou carteira digital para escanear o código QR abaixo:
            </p>

            <div className="flex justify-center mb-6">
              <div className="bg-white p-4 rounded-xl inline-block">
                {pixLoading ? (
                  <div className="w-56 h-56 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : pixError ? (
                  <div className="w-56 h-56 flex items-center justify-center text-center">
                    <p className="text-destructive text-sm">{pixError}</p>
                  </div>
                ) : pixQrCodeBase64 ? (
                  <img src={pixQrCodeBase64.startsWith("data:") ? pixQrCodeBase64 : `data:image/png;base64,${pixQrCodeBase64}`} alt="QR Code PIX" className="w-56 h-56" />
                ) : pixCopyPaste ? (
                  <QRCodeSVG value={pixCopyPaste} size={224} level="M" includeMargin={false} />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                )}
              </div>
            </div>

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
          </div>
        </div>

        {/* Receipt Upload + Auto Approval Section */}
        {!paymentConfirmed && (
          <div className="relative border-2 border-primary/30 rounded-xl overflow-hidden mb-6 bg-gradient-to-br from-primary/5 via-background to-accent/5">
            {/* Decorative top bar */}
            <div className="bg-gradient-to-r from-primary to-primary/80 px-6 py-3 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary-foreground" />
              <span className="text-primary-foreground font-semibold text-sm">Confirmação Rápida de Pagamento</span>
            </div>

            <div className="p-6">
              {/* Step indicator */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</div>
                  <span className="text-sm text-foreground font-medium">Pague o Pix</span>
                </div>
                <div className="h-px flex-1 bg-border" />
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</div>
                  <span className="text-sm text-foreground font-medium">Envie o comprovante</span>
                </div>
                <div className="h-px flex-1 bg-border" />
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold">3</div>
                  <span className="text-sm text-muted-foreground font-medium">Receba o atestado</span>
                </div>
              </div>

              <p className="text-muted-foreground text-sm mb-5 leading-relaxed">
                Após realizar o pagamento, envie o <strong className="text-foreground">comprovante de pagamento</strong> abaixo. 
                Seu atestado será gerado <strong className="text-foreground">automaticamente em segundos</strong>!
              </p>

              {/* Upload area */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleReceiptUpload}
                className="hidden"
              />

              {/* Rejection message */}
              {receiptRejected && (
                <div className="w-full border-2 border-destructive/40 bg-destructive/5 rounded-xl p-4 mb-4 flex items-start gap-3">
                  <XCircle className="w-8 h-8 text-destructive flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Comprovante Rejeitado</p>
                    <p className="text-xs text-muted-foreground mt-1">{rejectionReason}</p>
                    <p className="text-xs text-destructive font-medium mt-2">Por favor, realize o pagamento e envie um novo comprovante.</p>
                  </div>
                </div>
              )}

              {!receiptUploaded ? (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={receiptUploading}
                  className="w-full border-2 border-dashed border-primary/40 hover:border-primary rounded-xl p-6 transition-all hover:bg-primary/5 group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {receiptUploading ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-10 h-10 text-primary animate-spin" />
                      <span className="text-sm font-medium text-foreground">Enviando comprovante...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center transition-colors">
                        <Upload className="w-7 h-7 text-primary" />
                      </div>
                      <div className="text-center">
                        <span className="text-base font-semibold text-foreground block">Clique para enviar o comprovante</span>
                        <span className="text-xs text-muted-foreground mt-1 block">Formatos aceitos: JPG, PNG ou PDF (máx. 10MB)</span>
                      </div>
                    </div>
                  )}
                </button>
              ) : analyzingReceipt ? (
                <div className="w-full border-2 border-primary/40 bg-primary/5 rounded-xl p-4 flex items-center gap-3">
                  <Loader2 className="w-8 h-8 text-primary animate-spin flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Analisando comprovante...</p>
                    <p className="text-xs text-muted-foreground">Verificando os dados do pagamento automaticamente</p>
                  </div>
                  <AlertTriangle className="w-5 h-5 text-primary flex-shrink-0 animate-pulse" />
                </div>
              ) : (
                <div className="w-full border-2 border-green-500/40 bg-green-50 dark:bg-green-950/20 rounded-xl p-4 flex items-center gap-3">
                  <FileCheck className="w-8 h-8 text-green-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Comprovante enviado!</p>
                    <p className="text-xs text-muted-foreground truncate">{receiptFileName}</p>
                  </div>
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                </div>
              )}

              {/* WhatsApp support - blocked until receipt uploaded */}
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground text-center mb-3">
                  {receiptUploaded 
                    ? "Precisa de ajuda? Fale com nosso suporte:" 
                    : "Envie o comprovante acima para liberar o suporte via WhatsApp"}
                </p>
                {receiptUploaded ? (
                  <a
                    href={`https://api.whatsapp.com/send/?phone=5599984899640&text=${encodeURIComponent(`Olá! Enviei o comprovante de pagamento.\n\nPedido: ${orderId}\nNome: ${nome}\nValor: R$ ${valor}`)}&type=phone_number&app_absent=0`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-lg bg-[#25D366] text-white font-bold text-sm tracking-wide hover:bg-[#1ebe57] transition-colors flex items-center justify-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    FALAR COM SUPORTE
                  </a>
                ) : (
                  <button
                    disabled
                    className="w-full py-3 rounded-lg bg-muted text-muted-foreground font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-not-allowed opacity-60"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="opacity-50">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    ENVIE O COMPROVANTE PARA LIBERAR
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Payment confirmed + PDF ready */}
        {paymentConfirmed && pdfUrl && (
          <div className="border-2 border-green-500 bg-green-50 dark:bg-green-950/20 rounded-xl p-6 mb-6 text-center">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-6">Seu atestado médico está pronto. Clique abaixo para baixar:</p>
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

        {/* Payment confirmed, generating PDF */}
        {paymentConfirmed && !pdfUrl && (
          <div className="border-2 border-green-500 bg-green-50 dark:bg-green-950/20 rounded-xl p-6 mb-6 text-center">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-foreground mb-2">Pagamento Confirmado!</h3>
            <p className="text-muted-foreground text-sm mb-4">Seu atestado está sendo gerado. Aguarde alguns instantes...</p>
            <Loader2 className="w-6 h-6 animate-spin text-green-600 mx-auto" />
          </div>
        )}

        <div className="border border-border rounded-xl p-6 mb-6">
          <h3 className="text-lg font-bold text-foreground mb-5">Como pagar com Pix</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <Copy className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">Copie o código Pix acima e cole no app do seu banco ou carteira digital.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <QrCode className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">Utilize o app de seu banco ou carteira digital para escanear o código QR gerado.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                <Smartphone className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">O pagamento é confirmado automaticamente em segundos.</p>
            </div>
          </div>
        </div>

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

      {/* Floating WhatsApp support button */}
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
