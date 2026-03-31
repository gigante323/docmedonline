import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const PoliticaPrivacidade = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-primary hover:underline mb-8">
          <ArrowLeft className="w-4 h-4" /> Voltar ao início
        </Link>

        <h1 className="text-3xl font-bold text-foreground mb-8">Política de Privacidade</h1>

        <div className="prose prose-sm max-w-none space-y-6 text-foreground/80">
          <p>A <strong>DocMed Online</strong> está comprometida com a proteção da privacidade dos dados pessoais de seus usuários. Esta Política de Privacidade descreve como coletamos, utilizamos, armazenamos e protegemos suas informações.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">1. Informações Coletadas</h2>
          <p>Coletamos as seguintes informações pessoais quando você utiliza nossos serviços:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Nome completo, CPF e data de nascimento</li>
            <li>Endereço de e-mail e telefone</li>
            <li>Endereço residencial (CEP, cidade, estado, rua, número, bairro)</li>
            <li>Dados de saúde relacionados ao atestado solicitado</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">2. Uso das Informações</h2>
          <p>Utilizamos suas informações para:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Emissão e envio do atestado médico digital</li>
            <li>Comunicação sobre o status do seu pedido</li>
            <li>Cumprimento de obrigações legais e regulatórias</li>
            <li>Melhoria contínua dos nossos serviços</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">3. Armazenamento e Segurança</h2>
          <p>Seus dados são armazenados em servidores seguros com criptografia SSL/TLS. Adotamos medidas técnicas e organizacionais para proteger suas informações contra acesso não autorizado, alteração, divulgação ou destruição.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">4. Compartilhamento de Dados</h2>
          <p>Não vendemos, alugamos ou compartilhamos seus dados pessoais com terceiros, exceto quando necessário para:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Processamento de pagamentos (gateways de pagamento)</li>
            <li>Emissão do atestado pela unidade médica parceira</li>
            <li>Cumprimento de ordens judiciais ou requisições legais</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">5. Direitos do Titular</h2>
          <p>Em conformidade com a LGPD (Lei nº 13.709/2018), você tem direito a:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Acessar seus dados pessoais</li>
            <li>Solicitar correção de dados incompletos ou desatualizados</li>
            <li>Solicitar a exclusão de seus dados</li>
            <li>Revogar o consentimento a qualquer momento</li>
          </ul>

          <h2 className="text-xl font-semibold text-foreground mt-8">6. Cookies</h2>
          <p>Utilizamos cookies para melhorar a experiência de navegação. Você pode configurar seu navegador para recusar cookies, mas isso pode afetar a funcionalidade do site.</p>

          <h2 className="text-xl font-semibold text-foreground mt-8">7. Contato</h2>
          <p>Para dúvidas sobre esta política, entre em contato:</p>
          <p><strong>E-mail:</strong> medicinaonlinebrasil@citz.com.br<br />
          <strong>Telefone:</strong> (11) 3964-0020</p>

          <p className="text-muted-foreground text-xs mt-10">Última atualização: Março de 2026</p>
        </div>
      </div>
    </div>
  );
};

export default PoliticaPrivacidade;
