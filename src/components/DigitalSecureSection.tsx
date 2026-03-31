import { Lock, Clock, Mail, Headphones } from "lucide-react";

const features = [
  { icon: Lock, text: "Criptografia de dados de ponta a ponta" },
  { icon: Clock, text: "Formulário inteligente em menos de 5 minutos" },
  { icon: Mail, text: "Receba por email imediatamente" },
  { icon: Headphones, text: "Suporte disponível para qualquer dúvida" },
];

const DigitalSecureSection = () => {
  return (
    <section className="section-padding bg-background">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl md:text-4xl font-bold text-foreground mb-4">
          Processo 100% Digital e Seguro
        </h2>
        <p className="text-muted-foreground mb-10 max-w-2xl mx-auto">
          Nossa plataforma utiliza tecnologia de ponta para garantir a segurança dos seus dados e a rapidez no atendimento. Tudo feito de forma simples, rápida e totalmente online.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {features.map((f, i) => (
            <div key={i} className="flex items-center gap-4 card-elevated text-left">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center flex-shrink-0">
                <f.icon className="w-6 h-6 text-accent" />
              </div>
              <span className="text-foreground font-medium">{f.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DigitalSecureSection;
