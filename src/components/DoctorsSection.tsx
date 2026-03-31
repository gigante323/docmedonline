import { CheckCircle } from "lucide-react";
import medico2Img from "@/assets/medico2.png";

const DoctorsSection = () => {
  return (
    <section className="section-padding bg-background">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-12">
        <div className="flex-shrink-0">
          <img
            src={medico2Img}
            alt="Médico Profissional"
            className="h-[350px] object-contain drop-shadow-xl"
            loading="lazy"
            width={280}
            height={350}
          />
        </div>
        <div className="flex-1">
          <h2 className="text-2xl md:text-4xl font-bold text-foreground mb-4">
            Atendimento por Médicos Registrados
          </h2>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            Todos os nossos médicos são devidamente registrados e estão em conformidade com as normas legais brasileiras, garantindo total validade.
          </p>
          <ul className="space-y-3">
            {[
              "Médicos devidamente registrados",
              "Conformidade com as normas brasileiras",
              "Válido em todo o território nacional",
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-accent flex-shrink-0" />
                <span className="text-foreground font-medium">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default DoctorsSection;
