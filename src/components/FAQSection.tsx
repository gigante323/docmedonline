import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "O Atestado Médico online é realmente válido e aceito?",
    a: "Sim, com certeza! Nossos atestados são emitidos por médicos ativos devidamente registrados, portanto são amplamente aceitos por empresas, escolas, universidades e outras finalidades em todo o território nacional.",
  },
  {
    q: "Em quanto tempo recebo o atestado após o pagamento?",
    a: "O envio é praticamente instantâneo! Após a confirmação do seu pagamento (que geralmente ocorre em segundos para Pix e cartão de crédito), nosso sistema gera e envia automaticamente o atestado para o seu e-mail cadastrado.",
  },
  {
    q: "Quais informações preciso fornecer no questionário?",
    a: "Você precisará fornecer seu nome completo, CPF (para validação e segurança), data de nascimento, e responder a um questionário sintomático simples e objetivo. Todas as informações são protegidas por sigilo médico e criptografia.",
  },
  {
    q: "O pagamento é seguro? Quais formas são aceitas?",
    a: "Absolutamente seguro. Utilizamos uma plataforma de pagamento reconhecida e com as mais altas certificações de segurança do mercado. Aceitamos Pix, as principais bandeiras de cartão de crédito e boleto bancário.",
  },
  {
    q: "Posso usar o atestado para justificar faltas no trabalho ou na faculdade?",
    a: "Sim. Nossos atestados são elaborados para serem válidos para abono de faltas no trabalho (CLT), instituições de ensino e outras situações onde um comprovante médico é necessário.",
  },
  {
    q: "Como o médico avalia minha condição sem uma consulta presencial?",
    a: "Nosso serviço é focado em condições de baixa complexidade, onde a avaliação pode ser feita com segurança através de um questionário detalhado e bem estruturado (anamnese online). Este questionário foi desenvolvido por médicos e segue protocolos clínicos.",
  },
  {
    q: "E se meu atestado não for aceito?",
    a: "Temos um índice de aceitação altíssimo, pois nossos documentos são emitidos em total conformidade legal. Caso você enfrente qualquer problema de aceitação, oferecemos uma garantia de reembolso.",
  },
  {
    q: "Preciso de um atestado para quantos dias? Vocês emitem?",
    a: "Através do nosso sistema online, geralmente emitimos atestados para afastamentos de curta duração (1 a 7 dias), dependendo da análise das informações fornecidas no questionário e da condição relatada.",
  },
];

const FAQSection = () => {
  return (
    <section className="section-padding bg-background">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-foreground mb-4">
          Suas Dúvidas, Nossas Respostas Claras e Diretas!
        </h2>
        <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
          Reunimos as perguntas mais comuns para que você se sinta totalmente seguro e informado antes de solicitar seu atestado.
        </p>

        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((faq, i) => (
            <AccordionItem key={i} value={`faq-${i}`} className="card-elevated border-none">
              <AccordionTrigger className="text-left font-semibold text-foreground hover:no-underline px-2">
                {faq.q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed px-2">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default FAQSection;
