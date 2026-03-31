import { Link } from "react-router-dom";
import medicoImg from "@/assets/medico.png";
import logoImg from "@/assets/logo.png";

const HeroSection = () => {
  return (
    <section className="hero-gradient relative overflow-hidden min-h-[600px] flex flex-col">
      <nav className="relative z-10 flex items-center px-6 py-4">
        <img src={logoImg} alt="Medicina Online Brasil" className="h-12 w-12 rounded-full" />
      </nav>

      <div className="relative z-10 flex flex-1 flex-col md:flex-row items-center justify-center px-6 md:px-16 pb-16 gap-8">
        <div className="flex-1 max-w-2xl text-center md:text-left">
          <h1 className="text-3xl md:text-5xl font-extrabold text-primary-foreground leading-tight mb-6">
            Precisa de um Atestado Médico? Receba em PDF no seu Email, Simplesmente Por Meio De Um Questionário Online Em 5 Minutos!
          </h1>
          <p className="text-primary-foreground/90 text-base md:text-lg mb-8 leading-relaxed">
            Com nosso formulário inteligente, você escolhe a quantidade de dias de afastamento, e recebe seu atestado médico em PDF, assinado e Carimbado por médico ativo, diretamente no seu e-mail.
          </p>
          <p className="text-primary-foreground font-semibold text-lg mb-6">
            Atestado Médico Válido e Confiável
          </p>
          <Link to="/formulario" className="cta-button text-lg">
            Solicitar Meu Atestado Agora!
          </Link>
          <p className="text-primary-foreground/80 text-sm mt-6 max-w-xl leading-relaxed">
            <strong>Garantia Total de Validade e Aceitação:</strong> Nossos atestados são emitidos por médicos devidamente registrados, em conformidade com as normas legais brasileiras. Válido em todo território nacional.
          </p>
        </div>
        <div className="flex-shrink-0 hidden md:block">
          <img src={medicoImg} alt="Médica Profissional" className="h-[400px] object-contain drop-shadow-2xl" width={320} height={400} />
        </div>
      </div>

      {/* Background decorative shapes */}
      <div className="absolute top-0 left-0 w-full h-full opacity-10">
        <div className="absolute top-20 right-20 w-64 h-64 rounded-full bg-primary-foreground/20" />
        <div className="absolute bottom-10 left-10 w-48 h-48 rounded-full bg-primary-foreground/10" />
      </div>
    </section>
  );
};

export default HeroSection;
