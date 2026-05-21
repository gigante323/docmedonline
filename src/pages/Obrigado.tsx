import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle, Mail, Download, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const Obrigado = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId") || "";
  const nome = searchParams.get("nome") || "";
  const emailParam = searchParams.get("email") || "";

  const [email, setEmail] = useState(emailParam);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(true);

  // Fetch order info (email + pdf_url) and subscribe to updates
  useEffect(() => {
    if (!orderId) {
      setLoadingPdf(false);
      return;
    }

    let cancelled = false;

    const fetchOrder = async () => {
      const { data } = await supabase
        .from("orders")
        .select("email, pdf_url")
        .eq("id", orderId)
        .single();
      if (cancelled) return;
      if (data?.email && !email) setEmail(data.email);
      if (data?.pdf_url) {
        setPdfUrl(data.pdf_url);
        setLoadingPdf(false);
      }
    };
    fetchOrder();

    // Poll until pdf_url available (in case email/PDF still generating)
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("orders")
        .select("pdf_url")
        .eq("id", orderId)
        .single();
      if (cancelled) return;
      if (data?.pdf_url) {
        setPdfUrl(data.pdf_url);
        setLoadingPdf(false);
        clearInterval(interval);
      }
    }, 2500);

    // Realtime updates
    const channel = supabase
      .channel(`obrigado-${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload: any) => {
          const newPdfUrl = payload.new?.pdf_url;
          if (newPdfUrl) {
            setPdfUrl(newPdfUrl);
            setLoadingPdf(false);
            clearInterval(interval);
          }
        }
      )
      .subscribe();

    // Safety timeout (stop spinner after 30s even without pdf)
    const stopSpinner = setTimeout(() => setLoadingPdf(false), 30000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      clearTimeout(stopSpinner);
      supabase.removeChannel(channel);
    };
  }, [orderId, email]);

  const firstName = (nome || "").split(" ")[0] || "Paciente";
  const maskedEmail = email
    ? email.replace(/^(.).+(.@.+)$/, "$1•••$2")
    : "seu e-mail cadastrado";

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary py-4 text-center">
        <p className="text-primary-foreground font-bold text-sm md:text-base tracking-wide">
          PAGAMENTO CONFIRMADO COM SUCESSO!
        </p>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-100 dark:bg-green-950/40 mb-5">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Obrigado, {firstName}!
          </h1>
          <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
            Recebemos a confirmação do seu pagamento.
          </p>
        </div>

        {/* Email sent card */}
        <div className="border-2 border-primary/30 bg-gradient-to-br from-primary/5 via-background to-accent/5 rounded-2xl p-6 md:p-8 mb-6">
          <div className="flex items-start gap-4 mb-5">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Mail className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-foreground mb-2">
                Seu atestado foi enviado por e-mail
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Acabamos de enviar o atestado médico em PDF para{" "}
                <strong className="text-foreground">{maskedEmail}</strong>.
                Verifique sua caixa de entrada — e a pasta de spam, se necessário.
              </p>
            </div>
          </div>

          <div className="border-t border-border pt-5 mt-5">
            {loadingPdf ? (
              <div className="flex items-center justify-center gap-3 py-4">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">
                  Preparando o link de download...
                </span>
              </div>
            ) : pdfUrl ? (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-3 py-4 px-6 rounded-xl bg-accent text-accent-foreground font-bold text-base hover:opacity-90 transition-opacity shadow-lg"
              >
                <Download className="w-5 h-5" />
                Baixar atestado em PDF
              </a>
            ) : (
              <p className="text-center text-sm text-muted-foreground">
                Não recebeu o e-mail em alguns minutos? Entre em contato pelo suporte.
              </p>
            )}
          </div>
        </div>

        {/* Trust / next steps */}
        <div className="border border-border rounded-xl p-6 mb-6">
          <div className="flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground mb-1">
                Atestado válido e verificável
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                O documento possui QR Code e link público de validação. Empregadores
                e instituições podem confirmar a autenticidade informando o CPF.
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="text-sm text-primary underline hover:opacity-80"
          >
            Voltar para a página inicial
          </Link>
        </div>
      </div>

      <a
        href="https://api.whatsapp.com/send/?phone=5599984899640&text=Ol%C3%A1%2C%20preciso%20de%20suporte&type=phone_number&app_absent=0"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-[#25D366] hover:bg-[#1ebe57] text-white rounded-full p-4 shadow-lg transition-all hover:scale-110 flex items-center gap-2 group"
        aria-label="Suporte via WhatsApp"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      </a>
    </div>
  );
};

export default Obrigado;
