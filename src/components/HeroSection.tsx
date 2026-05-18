import { Link } from "react-router-dom";
import medicoImg from "@/assets/medico.png";
import logoImg from "@/assets/logo.png";

const HeroSection = () => {
  return (
    <section className="hero-gradient relative overflow-hidden min-h-[700px] flex flex-col">
      <nav className="relative z-10 flex items-center px-6 py-4">
        <img src={logoImg} alt="DocMed Online" className="h-12 w-12 rounded-lg" />
      </nav>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <h1 className="text-3xl md:text-5xl font-extrabold text-primary-foreground leading-tight mb-6 max-w-4xl">
          Precisa de um Atestado Médico? Receba em PDF no seu Email, Simplesmente Por Meio De Um Questionário Online Em 5 Minutos!
        </h1>
        <p className="text-primary-foreground/85 text-base md:text-lg mb-8 leading-relaxed max-w-3xl">
          Com nosso formulário inteligente, você escolhe a quantidade de dias de afastamento, e recebe seu atestado médico em PDF, assinado e Carimbado por médico ativo, diretamente no seu e-mail.
        </p>

        {/* Badge */}
        <div className="border-2 border-primary-foreground/40 rounded-xl px-10 py-4 mb-6">
          <span className="text-primary-foreground text-xl md:text-2xl font-semibold">
            Atestado Médico Válido e Confiável
          </span>
        </div>

        <Link to="/formulario" className="cta-button text-lg mb-3">
          Solicitar Meu Atestado Agora!
        </Link>

        <a
          href="https://wa.me/5599985544344"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-8 py-3 rounded-xl border-2 border-primary-foreground/60 text-primary-foreground font-bold text-sm hover:bg-primary-foreground/10 transition-colors mb-8"
        >
          Solicitar Laudo
        </a>

        <p className="text-primary-foreground/75 text-sm max-w-2xl leading-relaxed">
          <strong className="text-primary-foreground">Garantia Total de Validade e Aceitação:</strong> Nossos atestados são emitidos por médicos devidamente registrados, em conformidade com as normas legais brasileiras. Válido em todo território nacional para comprovação de faltas a empregadores, escolas, universidades e outras finalidades.
        </p>
      </div>

      {/* Background doctor image */}
      <div className="absolute bottom-0 left-0 opacity-20 pointer-events-none">
        <img src={medicoImg} alt="" className="h-[500px] object-contain" aria-hidden="true" />
      </div>
    </section>
  );
};

export default HeroSection;
