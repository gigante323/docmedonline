import { Link } from "react-router-dom";
import logoImg from "@/assets/logo.png";

const FooterSection = () => {
  return (
    <footer className="hero-gradient py-12 px-6">
      <div className="max-w-6xl mx-auto text-center">
        <img src={logoImg} alt="Medicina Online Brasil" className="h-14 w-14 rounded-full mx-auto mb-4" />
        <p className="text-primary-foreground font-bold text-lg mb-2">Medicina Online Brasil</p>
        <p className="text-primary-foreground/70 text-sm mb-6">
          Atestados médicos válidos, rápidos e seguros.
        </p>
        <Link to="/formulario" className="cta-button mb-8 inline-block">
          Solicitar Meu Atestado Agora!
        </Link>
        <p className="text-primary-foreground/50 text-xs mt-8">
          © {new Date().getFullYear()} Medicina Online Brasil. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
};

export default FooterSection;
