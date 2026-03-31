import { useState, useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Copy, Clock, Smartphone, QrCode, HelpCircle } from "lucide-react";
import qrcodePix from "@/assets/qrcode-pix.png";
import pixLogo from "@/assets/pix.svg";
import googlePayLogo from "@/assets/googlepay.png";
import { useToast } from "@/hooks/use-toast";

const Pagamento = () => {
  const [searchParams] = useSearchParams();
  const nome = searchParams.get("nome") || "Cliente";
  const valor = searchParams.get("valor") || "29,90";
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const pixKey = "00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890520400005303986540529.905802BR5925MEDICINA ONLINE BRASIL6009SAO PAULO62140510ATESTMED0163041A2B";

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
      await navigator.clipboard.writeText(pixKey);
      setCopied(true);
      toast({ title: "Chave Pix copiada!", description: "Cole no app do seu banco." });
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
          <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center justify-center gap-3">
            Código Pix gerado!
            <img src={pixLogo} alt="Pix" className="inline-block h-8 ml-2" />
          </h1>
        </div>

        <p className="text-center text-muted-foreground mb-8 leading-relaxed">
          Pronto, <strong className="text-foreground">{nome}</strong>! Seu Atestado Médico já está pronto! Efetue o pagamento com os dados abaixo e receba imediatamente o PDF em seu e-mail:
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

            <div className="flex justify-center mb-6">
              <img
                src={qrcodePix}
                alt="QR Code PIX"
                className="w-48 h-48 md:w-56 md:h-56"
                width={224}
                height={224}
              />
            </div>

            <button
              onClick={handleCopy}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-bold text-sm tracking-wide hover:opacity-90 transition-opacity"
            >
              {copied ? "✓ COPIADO!" : "COPIAR CHAVE PIX"}
            </button>

            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg py-3 px-4 flex items-center justify-center gap-2">
              <span className="text-lg">⏳</span>
              <span className="text-amber-700 font-medium text-sm">Aguardando pagamento...</span>
            </div>

          </div>
        </div>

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
                Seu pagamento será aprovado em alguns instantes.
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
        {/* Pagamento seguro via */}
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
