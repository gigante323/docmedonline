import { Link } from "react-router-dom";
import { ArrowLeft, Heart, Shield, Users, Award } from "lucide-react";
import logoImg from "@/assets/logo.png";

const SobreNos = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-primary hover:underline mb-8">
          <ArrowLeft className="w-4 h-4" /> Voltar ao início
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <img src={logoImg} alt="DocMed Online" className="h-16 w-16 rounded-lg" />
          <div>
            <h1 className="text-3xl font-bold text-foreground">Sobre Nós</h1>
            <p className="text-muted-foreground">DocMed Online</p>
          </div>
        </div>

        <div className="prose prose-sm max-w-none space-y-6 text-foreground/80">
          <p className="text-lg">
            A <strong>DocMed Online</strong> nasceu com a missão de democratizar o acesso à saúde digital no Brasil, oferecendo uma solução prática, segura e acessível para a emissão de atestados médicos.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-8">
            {[
              { icon: Heart, title: "Nossa Missão", desc: "Facilitar o acesso a documentos médicos com segurança, praticidade e rapidez para todos os brasileiros." },
              { icon: Shield, title: "Segurança", desc: "Todos os atestados são emitidos por médicos com CRM ativo, com assinatura digital e QR Code verificável." },
              { icon: Users, title: "Alcance Nacional", desc: "Atendemos em todas as regiões do Brasil, com clínicas e unidades parceiras em todo o território nacional." },
              { icon: Award, title: "Compromisso", desc: "Atuamos em total conformidade com as normas do CFM e a legislação brasileira vigente." },
            ].map((item) => (
              <div key={item.title} className="bg-card rounded-xl p-5 border border-border">
                <item.icon className="w-8 h-8 text-accent mb-3" />
                <h3 className="font-semibold text-foreground mb-1">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>

          <h2 className="text-xl font-semibold text-foreground mt-8">Como Funcionamos</h2>
          <p>Nosso processo é simples e 100% digital. Através de um formulário inteligente, você escolhe o tipo de atestado, informa seus dados e recebe o documento em PDF diretamente no seu e-mail, assinado e carimbado por um médico ativo.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">Nossos Valores</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Transparência:</strong> informações claras sobre nossos serviços e preços</li>
            <li><strong>Inovação:</strong> tecnologia de ponta para uma saúde digital acessível</li>
            <li><strong>Ética:</strong> atuação responsável e em conformidade com a legislação</li>
            <li><strong>Acessibilidade:</strong> atendimento em todo o território nacional</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">Dados da Empresa</h2>
          <p>
            <strong>Razão Social:</strong> Medicina Online Brasil LTDA<br />
            <strong>CNPJ:</strong> 63.341.429/0001-62<br />
            <strong>Endereço:</strong> A Vila São Vicente Mártir, nº 10 - Camaquã, Porto Alegre – RS, 91.910-002<br />
            <strong>Telefone:</strong> (11) 3964-0020<br />
            <strong>E-mail:</strong> medicinaonlinebrasil@citz.com.br
          </p>
        </div>
      </div>
    </div>
  );
};

export default SobreNos;
