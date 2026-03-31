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
          A satisfação de quem utiliza nossos serviços é o nosso maior indicador de sucesso. Veja o que pessoas como você estão dizendo sobre a facilidade, rapidez e confiança do nosso sistema.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {testimonials.map((t, i) => (
            <div key={i} className="card-elevated flex flex-col">
              <div className="flex gap-1 mb-3">
                {[...Array(5)].map((_, j) => (
                  <Star key={j} className="w-4 h-4 fill-amber-400 text-amber-400" />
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
                <div className="flex items-center justify-between mt-3">
                  <p className="text-muted-foreground text-xs">{t.time}</p>
                  <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <svg width="14" height="14" viewBox="0 0 24 24" className="text-primary">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Google
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
