import { useState, useMemo, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, QrCode, Smartphone, HelpCircle, Upload, Download, CheckCircle, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import pixLogo from "@/assets/pix.svg";
import googlePayLogo from "@/assets/googlepay.png";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generatePixPayload } from "@/lib/pix-payload";

const Pagamento = () => {
  const [searchParams] = useSearchParams();
  const nome = searchParams.get("nome") || "Cliente";
  const valor = searchParams.get("valor") || "29,90";
  const orderId = searchParams.get("orderId") || "";
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pixConfig, setPixConfig] = useState({
    pixKey: "",
    merchantName: "MEDICINA ONLINE BRASIL",
    merchantCity: "SAO PAULO",
  });
  const [pixLoading, setPixLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from("app_settings" as any)
        .select("key, value")
        .in("key", ["pix_key", "merchant_name", "merchant_city"]);

      if (data) {
        const settings: Record<string, string> = {};
        (data as any[]).forEach((row: any) => { settings[row.key] = row.value; });
        setPixConfig({
          pixKey: settings.pix_key || "",
          merchantName: settings.merchant_name || "MEDICINA ONLINE BRASIL",
          merchantCity: settings.merchant_city || "SAO PAULO",
        });
      }
      setPixLoading(false);
    };
    fetchSettings();
  }, []);

  // Generate PIX payload and QR code dynamically
  const valorNumerico = useMemo(() => {
    return parseFloat(valor.replace(",", ".")) || 29.9;
  }, [valor]);

  const pixPayload = useMemo(() => {
    if (!pixConfig.pixKey) return "";
    return generatePixPayload({
      ...pixConfig,
      amount: valorNumerico,
      description: "Atestado Medico",
      txId: orderId ? orderId.substring(0, 25) : "ATESTMED01",
    });
  }, [valorNumerico, orderId, pixConfig]);

  const vencimento = useMemo(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    const dia = String(now.getDate()).padStart(2, "0");
    const mes = String(now.getMonth() + 1).padStart(2, "0");
    const hora = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    return `${dia}/${mes} às ${hora}h${min}`;
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pixPayload);
      setCopied(true);
      toast({ title: "Pix Copia e Cola copiado!", description: "Cole no app do seu banco." });
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast({ title: "Erro ao copiar", description: "Tente copiar manualmente.", variant: "destructive" });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      toast({ title: "Arquivo inválido", description: "Envie uma imagem ou PDF do comprovante.", variant: "destructive" });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "O arquivo deve ter no máximo 10MB.", variant: "destructive" });
      return;
    }

    setReceiptFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setReceiptPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setReceiptPreview(null);
    }
  };

  const handleUploadReceipt = async () => {
    if (!receiptFile || !orderId) return;
    setUploading(true);

    try {
      const ext = receiptFile.name.split(".").pop() || "png";
      const fileName = `receipt_${orderId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(fileName, receiptFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("receipts")
        .getPublicUrl(fileName);

      await (supabase
        .from("orders")
        .update({ receipt_url: urlData.publicUrl, status: "receipt_uploaded" }) as any)
        .eq("id", orderId);

      setReceiptUploaded(true);
      toast({ title: "Comprovante enviado!", description: "Agora confirme seu pagamento." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erro ao enviar", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!orderId) return;
    setConfirming(true);
    setGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke("generate-certificate", {
        body: { orderId },
      });

      if (error) throw error;

      setPdfUrl(data.pdfUrl);
      setPaymentConfirmed(true);
      toast({ title: "Pagamento confirmado!", description: "Seu atestado está pronto para download." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erro ao gerar atestado", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setConfirming(false);
      setGenerating(false);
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
          <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center justify-center gap-3">
            Código Pix gerado!
            <img src={pixLogo} alt="Pix" className="inline-block h-8 ml-2" />
          </h1>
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

            {/* QR Code gerado dinamicamente */}
            <div className="flex justify-center mb-6">
              <div className="bg-white p-4 rounded-xl inline-block">
                <QRCodeSVG
                  value={pixPayload}
                  size={224}
                  level="M"
                  includeMargin={false}
                />
              </div>
            </div>

            {/* Pix Copia e Cola */}
            <div className="mb-4">
              <p className="text-muted-foreground text-xs mb-2">Pix Copia e Cola:</p>
              <div className="bg-muted rounded-lg p-3 text-xs text-foreground break-all font-mono max-h-20 overflow-y-auto">
                {pixPayload}
              </div>
            </div>

            <button
              onClick={handleCopy}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-bold text-sm tracking-wide hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" />
              {copied ? "✓ COPIADO!" : "COPIAR PIX COPIA E COLA"}
            </button>

            {!paymentConfirmed && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg py-3 px-4 flex items-center justify-center gap-2">
                <span className="text-lg">⏳</span>
                <span className="text-amber-700 font-medium text-sm">Aguardando pagamento...</span>
              </div>
            )}
          </div>
        </div>

        {/* Upload Receipt Section */}
        {!paymentConfirmed && (
          <div className="border border-border rounded-xl p-6 mb-6">
            <h3 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              Enviar Comprovante de Pagamento
            </h3>
            <p className="text-muted-foreground text-sm mb-4">
              Após realizar o pagamento via Pix, envie o comprovante abaixo para liberar o download do seu atestado.
            </p>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,application/pdf"
              className="hidden"
              onChange={handleFileSelect}
            />

            {!receiptFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer"
              >
                <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-foreground font-medium">Clique para selecionar o comprovante</p>
                <p className="text-muted-foreground text-xs mt-1">Imagem ou PDF • Máximo 10MB</p>
              </button>
            ) : (
              <div className="space-y-4">
                {receiptPreview && (
                  <div className="flex justify-center">
                    <img src={receiptPreview} alt="Comprovante" className="max-h-48 rounded-lg border border-border" />
                  </div>
                )}
                <div className="flex items-center gap-2 bg-muted/50 rounded-lg p-3">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                  <span className="text-foreground text-sm truncate">{receiptFile.name}</span>
                  <button
                    onClick={() => {
                      setReceiptFile(null);
                      setReceiptPreview(null);
                      setReceiptUploaded(false);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="ml-auto text-muted-foreground text-xs hover:text-foreground"
                  >
                    Trocar
                  </button>
                </div>

                {!receiptUploaded && (
                  <button
                    onClick={handleUploadReceipt}
                    disabled={uploading}
                    className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {uploading ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" /> Enviando...
                      </span>
                    ) : (
                      "Enviar Comprovante"
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Já fiz o pagamento - always visible, disabled until receipt uploaded */}
            <button
              onClick={handleConfirmPayment}
              disabled={!receiptUploaded || confirming}
              className={`w-full mt-4 py-4 rounded-xl font-bold text-base transition-all shadow-lg flex items-center justify-center gap-2 ${
                receiptUploaded
                  ? "bg-green-600 text-white hover:bg-green-700 cursor-pointer"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              {confirming ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {generating ? "Gerando atestado..." : "Confirmando..."}
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  Já fiz o pagamento
                </>
              )}
            </button>
            {!receiptUploaded && (
              <p className="text-muted-foreground text-xs text-center mt-2">
                Envie o comprovante acima para liberar este botão
              </p>
            )}
          </div>
        )}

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
                Envie o comprovante e confirme o pagamento para receber o atestado.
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
          <div className="mt-6 flex items-center justify-center gap-2">
            <span className="text-muted-foreground text-sm">Pagamento seguro via</span>
            <img src={googlePayLogo} alt="Google Pay" className="h-6" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Pagamento;
