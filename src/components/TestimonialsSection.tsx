import { Star } from "lucide-react";

const testimonials = [
  {
    text: "Muito rápido e fácil, recebi meu atestado em menos de 10 minutos! Salvaram meu dia, precisava urgente para o trabalho.",
    name: "João Maciel Santos",
    location: "Curitiba/PR",
    time: "Avaliado há 3 dias",
  },
  {
    text: "Recomendo demais! O processo é super prático e simples. O atestado foi aceito sem problemas na faculdade.",
    name: "Mariana Ribeiro",
    location: "São Paulo/SP",
    time: "Avaliado há 5 dias",
  },
  {
    text: "Muito melhor do que ficar esperando em fila de postinho. Funcionou perfeitamente e chegou na mesma hora.",
    name: "Felipe Almeida Mattos",
    location: "Belo Horizonte/MG",
    time: "Avaliado há 1 semana",
  },
  {
    text: "Salvou meu dia! Precisei para o trabalho e foi aceito sem problemas. O preço é justo pela rapidez.",
    name: "Carlos Silveira",
    location: "Recife/PE",
    time: "Avaliado há 2 dias",
  },
];

const TestimonialsSection = () => {
  return (
    <section className="section-padding bg-card">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-foreground mb-4">
          Milhares de Brasileiros Já Aprovaram!
        </h2>
        <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
          A satisfação de quem utiliza nossos serviços é o nosso maior indicador de sucesso.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {testimonials.map((t, i) => (
            <div key={i} className="card-elevated flex flex-col">
              <div className="flex gap-1 mb-3">
                {[...Array(5)].map((_, j) => (
                  <Star key={j} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <p className="text-foreground text-sm leading-relaxed flex-1 mb-4">"{t.text}"</p>
              <div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                    {t.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">{t.name}</p>
                    <p className="text-muted-foreground text-xs">{t.location}</p>
                  </div>
                </div>
                <p className="text-muted-foreground text-xs mt-2">{t.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
