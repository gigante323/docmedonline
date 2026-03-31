import { Scale, ShieldCheck, Eye, Headphones, RefreshCcw, MapPin } from "lucide-react";

const trustItems = [
  {
    icon: Scale,
    title: "Validade Jurídica Comprovada",
    description: "Atestados emitidos por médicos ativos, seguindo as diretrizes e normas legais brasileiras para a emissão.",
  },
  {
    icon: ShieldCheck,
    title: "Privacidade e Segurança de Dados Nível Bancário",
    description: "Utilizamos criptografia SSL de 256 bits e as melhores práticas de segurança para proteger seus dados.",
  },
  {
    icon: Eye,
    title: "Processo 100% Transparente e Honesto",
    description: "Sem letras miúdas ou taxas escondidas. Valor único que cobre todo o processo, da solicitação ao recebimento.",
  },
  {
    icon: Headphones,
    title: "Suporte Humanizado e Eficiente",
    description: "Nossa equipe de atendimento está pronta para te ajudar com qualquer dúvida, antes, durante ou após a solicitação.",
  },
  {
    icon: RefreshCcw,
    title: "Satisfação Garantida ou Seu Dinheiro de Volta",
    description: "Caso seu atestado não seja aceito por motivos de legitimidade (mediante comprovação), devolvemos seu pagamento integralmente.",
  },
  {
    icon: MapPin,
    title: "Aceitação Nacional",
    description: "Nossos atestados são válidos em todo o território brasileiro, para as mais diversas finalidades que exigem comprovação médica.",
  },
];

const TrustSection = () => {
  return (
    <section className="section-padding bg-card">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-foreground mb-4">
          Sua Confiança e Segurança São Pilares do Nosso Serviço
        </h2>
        <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
          Entendemos a importância de um serviço confiável. Por isso, oferecemos garantias claras para sua total tranquilidade.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trustItems.map((item, i) => (
            <div key={i} className="card-elevated">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <item.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-bold text-foreground mb-2">{item.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustSection;
