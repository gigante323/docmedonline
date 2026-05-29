import { CheckCircle, Lock, Clock, Mail, Headphones } from "lucide-react";
import medicoImg from "@/assets/medico.png";

const features = [
  { icon: Lock, text: "Criptografia de dados de ponta a ponta" },
  { icon: Clock, text: "Formulário inteligente em menos de 5 minutos" },
  { icon: Mail, text: "Receba por email imediatamente" },
  { icon: Headphones, text: "Suporte disponível para qualquer dúvida" },
];

const DigitalSecureSection = () => {
  return (
    <section className="section-padding bg-background">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-foreground mb-4">
          Processo 100% Digital e Seguro
        </h2>
        <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
          Nossa plataforma utiliza tecnologia de ponta para garantir a segurança dos seus dados e a rapidez no atendimento. Tudo feito de forma simples, rápida e totalmente online.
        </p>

        <div className="flex flex-col md:flex-row items-center gap-10">
          {/* Doctor image */}
          <div className="flex-shrink-0">
            <img
              src={medicoImg}
              alt="Médica Profissional"
              className="h-[350px] object-contain drop-shadow-xl"
              loading="lazy"
              width={280}
              height={350}
            />
          </div>

          {/* Features list */}
          <div className="flex-1 space-y-5">
            {features.map((f, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-6 h-6 text-accent" />
                </div>
                <span className="text-foreground font-medium text-base">{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default DigitalSecureSection;
