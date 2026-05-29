import { Shield, Lock, CheckCircle } from "lucide-react";
import { Link } from "react-router-dom";

const FooterSection = () => {
  return (
    <footer className="bg-foreground/95 py-12 px-6">
      <div className="max-w-4xl mx-auto text-center">
        <p className="text-primary-foreground font-bold text-lg mb-3">MEDICINA ONLINE BRASIL LTDA</p>
        <p className="text-primary-foreground/60 text-sm mb-1">CNPJ: 63.341.429/0001-62</p>
        <p className="text-primary-foreground/60 text-sm mb-1">
          A Vila São Vicente Mártir, nº 10 - Camaquã, Porto Alegre – RS, 91.910-002
        </p>
        <p className="text-primary-foreground/60 text-sm mb-6">
          Contato: (11) 3964-0020 |{" "}
          <a href="mailto:medicinaonlinebrasil@citz.com.br" className="text-primary hover:underline">
            medicinaonlinebrasil@citz.com.br
          </a>
        </p>

        {/* Links */}
        <div className="flex items-center justify-center gap-6 mb-8">
          <Link to="/politica-de-privacidade" className="text-primary text-sm hover:underline">Política de Privacidade</Link>
          <Link to="/termos-de-uso" className="text-primary text-sm hover:underline">Termos de Uso</Link>
          <Link to="/sobre-nos" className="text-primary text-sm hover:underline">Sobre Nós</Link>
        </div>

        {/* Security badges */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex items-center gap-2 bg-primary-foreground/10 rounded-lg px-4 py-2.5">
            <Shield className="w-4 h-4 text-primary-foreground/60" />
            <span className="text-primary-foreground/70 text-sm font-medium">Site Seguro SSL</span>
          </div>
          <div className="flex items-center gap-2 bg-primary-foreground/10 rounded-lg px-4 py-2.5">
            <Lock className="w-4 h-4 text-primary-foreground/60" />
            <span className="text-primary-foreground/70 text-sm font-medium">Pagamento Protegido</span>
          </div>
          <div className="flex items-center gap-2 bg-primary-foreground/10 rounded-lg px-4 py-2.5">
            <CheckCircle className="w-4 h-4 text-primary-foreground/60" />
            <span className="text-primary-foreground/70 text-sm font-medium">Conformidade CFM</span>
          </div>
        </div>

        <p className="text-primary-foreground/70 text-sm mb-2">
          Medicina Online Brasil. Todos os direitos reservados.
        </p>
        <p className="text-primary-foreground/50 text-xs italic">
          Inovação, Cuidado e Segurança para sua Saúde Digital.
        </p>
      </div>
    </footer>
  );
};

export default FooterSection;
