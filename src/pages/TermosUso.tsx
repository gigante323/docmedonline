import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const TermosUso = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-primary hover:underline mb-8">
          <ArrowLeft className="w-4 h-4" /> Voltar ao início
        </Link>

        <h1 className="text-3xl font-bold text-foreground mb-8">Termos de Uso</h1>

        <div className="prose prose-sm max-w-none space-y-6 text-foreground/80">
          <p>Ao utilizar os serviços da <strong>DocMed Online</strong>, você concorda com os termos e condições descritos abaixo. Leia atentamente antes de prosseguir.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">1. Aceitação dos Termos</h2>
          <p>Ao acessar e utilizar este site, você declara ter lido, compreendido e concordado com estes Termos de Uso. Caso não concorde, não utilize nossos serviços.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">2. Descrição dos Serviços</h2>
          <p>A DocMed Online é uma plataforma que facilita a solicitação de atestados médicos digitais, emitidos por médicos devidamente registrados no Conselho Regional de Medicina (CRM), em conformidade com a legislação brasileira vigente.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">3. Responsabilidades do Usuário</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Fornecer informações verdadeiras, completas e atualizadas</li>
            <li>Utilizar o atestado apenas para fins legítimos e legais</li>
            <li>Não compartilhar credenciais de acesso com terceiros</li>
            <li>Responsabilizar-se pelo uso indevido das informações fornecidas</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">4. Pagamento</h2>
          <p>Os valores cobrados pelos serviços são informados durante o processo de solicitação. O pagamento é processado por gateways seguros e certificados. Após a confirmação do pagamento, o atestado será enviado ao e-mail informado.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">5. Política de Reembolso</h2>
          <p>O reembolso poderá ser solicitado em até 7 dias após a compra, desde que o atestado não tenha sido utilizado. Solicitações devem ser feitas por e-mail.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">6. Propriedade Intelectual</h2>
          <p>Todo o conteúdo do site, incluindo textos, imagens, logotipos e design, é de propriedade da DocMed Online e está protegido pelas leis de direitos autorais. É proibida a reprodução sem autorização.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">7. Limitação de Responsabilidade</h2>
          <p>A DocMed Online não se responsabiliza por:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Uso indevido dos atestados por parte do usuário</li>
            <li>Interrupções temporárias nos serviços por motivos técnicos</li>
            <li>Informações incorretas fornecidas pelo usuário</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">8. Alterações nos Termos</h2>
          <p>Reservamo-nos o direito de atualizar estes Termos a qualquer momento. As alterações entrarão em vigor imediatamente após a publicação no site.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">9. Foro</h2>
          <p>Fica eleito o foro da comarca de Porto Alegre/RS para dirimir quaisquer controvérsias decorrentes destes Termos.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">10. Contato</h2>
          <p><strong>E-mail:</strong> medicinaonlinebrasil@citz.com.br<br />
          <strong>Telefone:</strong> (11) 3964-0020</p>

          <p className="text-muted-foreground text-xs mt-10">Última atualização: Março de 2026</p>
        </div>
      </div>
    </div>
  );
};

export default TermosUso;
