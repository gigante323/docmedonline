import { Link } from "react-router-dom";
import { Clock, ArrowRight, ShieldCheck, UserRound, Star, Menu } from "lucide-react";
import doctorImg from "@/assets/hero_doctor.jpg";
import logoImg from "@/assets/logo.png";

const HeroSection = () => {
  return (
    <section className="relative overflow-hidden bg-[#0d3d2e] text-white">
      {/* Top nav */}
      <nav className="relative z-10 max-w-7xl mx-auto px-5 md:px-10 py-5 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <span className="w-11 h-11 rounded-full bg-white flex items-center justify-center overflow-hidden">
            <img src={logoImg} alt="JustMed" className="w-9 h-9 object-contain" />
          </span>
        </Link>

        <ul className="hidden lg:flex items-center gap-9 text-sm font-medium text-white/90">
          <li><a href="#como-funciona" className="hover:text-white">Como funciona</a></li>
          <li><a href="#diferenciais" className="hover:text-white">Diferenciais</a></li>
          <li><a href="#opinioes" className="hover:text-white">Opiniões</a></li>
          <li><a href="#duvidas" className="hover:text-white">Dúvidas</a></li>
          <li><a href="#sobre" className="hover:text-white">Sobre</a></li>
        </ul>

        <div className="flex items-center gap-3">
          <Link
            to="/formulario"
            className="hidden md:inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-sm transition-colors shadow-lg shadow-emerald-500/20"
          >
            Solicitar atestado
          </Link>
          <button className="lg:hidden text-white" aria-label="Abrir menu">
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </nav>

      {/* Hero content */}
      <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-10 pt-6 pb-16 md:py-16 grid lg:grid-cols-2 gap-10 items-center">
        {/* Left */}
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-900/60 border border-emerald-400/40 text-emerald-200 text-sm font-medium mb-7">
            <Clock className="w-4 h-4" />
            Atendimento 24h, todos os dias
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold leading-[1.05] tracking-tight">
            Atestado<br />
            médico online,<br />
            <span className="text-amber-300 font-extrabold">receba em</span><br />
            <span className="text-amber-300 font-extrabold">até 5 minutos.</span>
          </h1>

          <p className="text-white/80 text-base md:text-lg mt-6 leading-relaxed max-w-xl mx-auto lg:mx-0">
            Você preenche a anamnese e um médico com CRM ativo emite o documento com assinatura digital.
            Validade nacional, conforme a Resolução CFM nº 2.314/2022.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center lg:items-start gap-5 lg:gap-6">
            <div className="flex flex-col gap-3 w-full sm:w-auto items-center sm:items-stretch">
              <Link
                to="/formulario"
                className="inline-flex items-center justify-center gap-3 px-7 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-extrabold text-base transition-colors shadow-lg shadow-emerald-500/30"
              >
                Solicitar atestado
                <ArrowRight className="w-5 h-5" />
              </Link>
              <a
                href="https://wa.me/5599985544344?text=Ol%C3%A1%2C%20gostaria%20de%20solicitar%20um%20laudo%20m%C3%A9dico."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-sm transition-colors shadow-md shadow-emerald-500/20"
              >
                Solicitar Laudo
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {[
                  "https://randomuser.me/api/portraits/women/68.jpg",
                  "https://randomuser.me/api/portraits/men/32.jpg",
                  "https://randomuser.me/api/portraits/women/44.jpg",
                  "https://randomuser.me/api/portraits/men/75.jpg",
                ].map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`Avaliação ${i + 1}`}
                    loading="lazy"
                    className="w-9 h-9 rounded-full border-2 border-[#0d3d2e] object-cover"
                  />
                ))}
              </div>
              <div className="text-left">
                <div className="flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                  ))}
                </div>
                <p className="text-xs text-white/85 mt-0.5">1.235+ avaliações no Google</p>
              </div>
            </div>
          </div>

          <p className="text-white/60 text-xs mt-4">Entrega por e-mail ou WhatsApp</p>
        </div>

        {/* Right — doctor image with badges */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="relative rounded-[2rem] overflow-hidden ring-1 ring-emerald-400/20 shadow-2xl">
            <img
              src={doctorImg}
              alt="Médica atendendo online"
              className="w-full h-[420px] md:h-[520px] object-cover"
              width={1024}
              height={1024}
            />

            {/* CRM ativo badge */}
            <div className="absolute top-4 right-4 flex items-center gap-2 bg-[#0d3d2e]/85 backdrop-blur border border-emerald-400/30 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
              <UserRound className="w-3.5 h-3.5 text-emerald-300" />
              CRM ativo
            </div>

            {/* Floating circular avatars */}
            <div className="absolute top-16 right-6 w-14 h-14 rounded-full border-4 border-[#0d3d2e] bg-white/90 flex items-center justify-center">
              <UserRound className="w-6 h-6 text-emerald-700" />
            </div>
            <div className="absolute bottom-24 left-4 w-14 h-14 rounded-full border-4 border-[#0d3d2e] bg-white/90 flex items-center justify-center">
              <UserRound className="w-6 h-6 text-emerald-700" />
            </div>

            {/* CFM badge */}
            <div className="absolute bottom-4 right-4 flex items-center gap-2 bg-[#0d3d2e]/85 backdrop-blur border border-emerald-400/30 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              CFM 2.314/2022
            </div>
          </div>
        </div>
      </div>

      {/* Bottom disclaimer */}
      <div className="relative z-10 border-t border-white/10">
        <p className="max-w-4xl mx-auto px-5 py-6 text-center text-xs md:text-sm text-white/70 leading-relaxed">
          Serviço de telemedicina para condições de baixa complexidade, conforme Resolução CFM nº 2.314/2022 e
          Lei 13.989/2020. Não substitui atendimento presencial de emergência.
        </p>
      </div>
    </section>
  );
};

export default HeroSection;
