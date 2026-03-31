const stats = [
  { value: "15,000+", label: "Atestados Emitidos" },
  { value: "98.7%", label: "Clientes Satisfeitos" },
  { value: "<5 min", label: "Tempo Médio de Solicitação" },
  { value: "24/7", label: "Disponibilidade" },
];

const StatsSection = () => {
  return (
    <section className="hero-gradient section-padding">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-bold text-center text-primary-foreground mb-4">
          Nossos Números Falam Por Nós
        </h2>
        <p className="text-primary-foreground/80 text-center mb-12 max-w-xl mx-auto">
          Construímos uma trajetória de confiança, refletida em cada atendimento.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <div key={i} className="text-center bg-primary-foreground/10 backdrop-blur-sm rounded-xl p-6">
              <div className="text-3xl md:text-4xl font-extrabold text-primary-foreground mb-2">
                {stat.value}
              </div>
              <div className="text-primary-foreground/80 text-sm">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StatsSection;
