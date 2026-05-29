import { FileText, CreditCard, Mail } from "lucide-react";

const steps = [
  {
    icon: FileText,
    title: "1. Preencha o Formulário Inteligente",
    description: "Clique em 'Solicitar Meu Atestado Agora!' e preencha nosso formulário online (menos de 5 minutos). Ele foi elaborado por profissionais para coletar somente as informações necessárias. Seus dados são protegidos com criptografia de ponta.",
  },
  {
    icon: CreditCard,
    title: "2. Realize o Pagamento Seguro",
    description: "Efetue o pagamento de forma totalmente segura através da nossa plataforma. Aceitamos Pix para sua maior conveniência. Sem taxas ocultas, sem surpresas.",
  },
  {
    icon: Mail,
    title: "3. Receba Seu Atestado Válido na mesma hora",
    description: "Após uma rápida análise, seu atestado médico original assinado por um médico será enviado imediatamente para o seu e-mail em formato PDF. Pronto para imprimir ou apresentar digitalmente.",
  },
];

const StepsSection = () => {
  return (
    <section className="section-padding bg-card">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-foreground mb-4">
          Receber Seu Atestado Médico Nunca Foi Tão Fácil!
        </h2>
        <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
          Veja como em 3 passos simples e rápidos você garante seu atestado com toda a comodidade e segurança.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, index) => (
            <div key={index} className="card-elevated text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <step.icon className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-3">{step.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StepsSection;
