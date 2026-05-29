import { useState } from "react";
import {
  ChevronDown,
  Check,
  Wind,
  Bug,
  Stethoscope,
  Activity,
  HeartPulse,
  Brain,
  Eye,
  Ear,
  Thermometer,
  Pill,
  Bone,
  Baby,
  Smile,
} from "lucide-react";

export type MotivoCategoria = {
  nome: string;
  icon: React.ComponentType<{ className?: string }>;
  itens: string[];
};

export const categoriasMotivos: MotivoCategoria[] = [
  {
    nome: "Respiratórias",
    icon: Wind,
    itens: [
      "Alergia respiratória",
      "Amigdalite",
      "Asma",
      "Bronquite",
      "COVID-19",
      "Faringite",
      "Gripe",
      "Laringite",
      "Pneumonia",
      "Resfriado comum",
      "Rinite alérgica",
      "Sinusite",
      "Traqueíte",
      "Tosse persistente",
    ],
  },
  {
    nome: "Infecciosas e Virais",
    icon: Bug,
    itens: [
      "Catapora",
      "Caxumba",
      "Chikungunya",
      "Conjuntivite",
      "Dengue",
      "Erisipela",
      "Febre amarela",
      "Gastroenterite viral",
      "H1N1",
      "Hepatite A",
      "Herpes labial",
      "Herpes zoster",
      "Infecção bacteriana",
      "Mononucleose",
      "Otite",
      "Rubéola",
      "Sarampo",
      "Virose",
      "Zika",
    ],
  },
  {
    nome: "Gastrointestinais e Urinárias",
    icon: Stethoscope,
    itens: [
      "Apendicite",
      "Cálculo renal",
      "Cólica intestinal",
      "Cólica menstrual",
      "Cólica renal",
      "Constipação",
      "Diarreia aguda",
      "Diverticulite",
      "Esofagite",
      "Gastrite",
      "Gastroenterite",
      "Hemorroidas",
      "Infecção urinária",
      "Intoxicação alimentar",
      "Náuseas e vômitos",
      "Refluxo gastroesofágico",
      "Síndrome do intestino irritável",
      "Úlcera",
    ],
  },
  {
    nome: "Dor e Musculoesqueléticas",
    icon: Activity,
    itens: [
      "Bursite",
      "Cervicalgia",
      "Ciatalgia",
      "Cãibras musculares",
      "Distensão muscular",
      "Dor lombar (lombalgia)",
      "Dor nas costas",
      "Dor no joelho",
      "Dor no ombro",
      "Entorse",
      "Enxaqueca",
      "Epicondilite",
      "Fascite plantar",
      "Hérnia de disco",
      "Lesão por esforço repetitivo (LER)",
      "Tendinite",
      "Torcicolo",
      "Trauma leve",
    ],
  },
  {
    nome: "Ortopédicas",
    icon: Bone,
    itens: [
      "Artrite",
      "Artrose",
      "Contusão",
      "Entorse de tornozelo",
      "Fratura leve",
      "Imobilização ortopédica",
      "Luxação",
      "Pós-operatório ortopédico",
      "Reabilitação física",
    ],
  },
  {
    nome: "Neurológicas",
    icon: Brain,
    itens: [
      "Cefaleia tensional",
      "Crise convulsiva",
      "Enxaqueca com aura",
      "Labirintite",
      "Neuralgia",
      "Síndrome vertiginosa",
      "Tontura",
      "Vertigem postural",
    ],
  },
  {
    nome: "Saúde Mental",
    icon: Smile,
    itens: [
      "Ansiedade generalizada",
      "Burnout",
      "Crise de pânico",
      "Depressão",
      "Estresse agudo",
      "Fadiga emocional",
      "Insônia",
      "Síndrome do esgotamento profissional",
      "Transtorno de adaptação",
      "Transtorno do sono",
    ],
  },
  {
    nome: "Oftalmológicas e Auditivas",
    icon: Eye,
    itens: [
      "Blefarite",
      "Conjuntivite alérgica",
      "Conjuntivite bacteriana",
      "Conjuntivite viral",
      "Olho seco",
      "Orçalho (terçol)",
      "Cerúmen impactado",
      "Otalgia",
      "Otite externa",
      "Otite média",
      "Zumbido",
    ],
  },
  {
    nome: "Dermatológicas",
    icon: Pill,
    itens: [
      "Acne inflamatória",
      "Alergia de pele",
      "Dermatite atópica",
      "Dermatite de contato",
      "Eczema",
      "Micose",
      "Picada de inseto",
      "Queimadura solar",
      "Urticária",
    ],
  },
  {
    nome: "Cardiovasculares e Metabólicas",
    icon: HeartPulse,
    itens: [
      "Arritmia leve",
      "Crise hipertensiva",
      "Hipertensão arterial",
      "Hipoglicemia",
      "Hipotensão",
      "Palpitações",
      "Taquicardia",
    ],
  },
  {
    nome: "Febris e Sintomas Gerais",
    icon: Thermometer,
    itens: [
      "Astenia (fraqueza)",
      "Calafrios",
      "Desidratação",
      "Febre persistente",
      "Mal-estar geral",
      "Sudorese excessiva",
      "Tontura",
    ],
  },
  {
    nome: "Saúde da Mulher e Família",
    icon: Baby,
    itens: [
      "Cólica menstrual intensa",
      "Corrimento vaginal",
      "Endometriose",
      "Infecção ginecológica",
      "Pós-parto",
      "Síndrome pré-menstrual (TPM)",
      "Acompanhamento de familiar",
      "Acompanhamento pediátrico",
    ],
  },
  {
    nome: "Pós-operatório e Procedimentos",
    icon: Ear,
    itens: [
      "Pós-consulta médica",
      "Pós-exame invasivo",
      "Pós-procedimento odontológico",
      "Pós-cirurgia ambulatorial",
      "Recuperação de procedimento estético",
      "Repouso médico recomendado",
    ],
  },
];

interface Props {
  selecionados: string[];
  onChange: (lista: string[]) => void;
  maxSelecao?: number;
}

const MotivoAfastamentoStep = ({ selecionados, onChange, maxSelecao = 3 }: Props) => {
  const [aberta, setAberta] = useState<string | null>(null);

  const toggleItem = (item: string) => {
    if (selecionados.includes(item)) {
      onChange(selecionados.filter((i) => i !== item));
    } else {
      if (selecionados.length >= maxSelecao) return;
      onChange([...selecionados, item]);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground mb-1">Motivo do Afastamento</h2>
      <p className="text-muted-foreground text-sm mb-5">
        Selecione até {maxSelecao} motivos:
      </p>

      <div className="space-y-3">
        {categoriasMotivos.map((cat) => {
          const Icon = cat.icon;
          const isOpen = aberta === cat.nome;
          const selecionadosNaCat = cat.itens.filter((i) => selecionados.includes(i)).length;
          return (
            <div
              key={cat.nome}
              className="border border-border rounded-xl overflow-hidden bg-card transition-shadow hover:shadow-sm"
            >
              <button
                type="button"
                onClick={() => setAberta(isOpen ? null : cat.nome)}
                className="w-full flex items-center justify-between px-4 py-4 text-left"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-5 h-5 text-muted-foreground" />
                  <span className="font-bold text-foreground">{cat.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold rounded-full px-2.5 py-1 ${
                      selecionadosNaCat > 0
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {selecionadosNaCat > 0 ? `${selecionadosNaCat}/${cat.itens.length}` : cat.itens.length}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-muted-foreground transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-border px-2 py-2 bg-muted/30">
                  {cat.itens.map((item) => {
                    const checked = selecionados.includes(item);
                    const disabled = !checked && selecionados.length >= maxSelecao;
                    return (
                      <button
                        key={item}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleItem(item)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors ${
                          checked
                            ? "bg-primary/10 text-foreground"
                            : disabled
                            ? "text-muted-foreground/60 cursor-not-allowed"
                            : "hover:bg-card text-foreground"
                        }`}
                      >
                        <span className="text-sm">{item}</span>
                        <span
                          className={`flex items-center justify-center w-5 h-5 rounded-md border-2 transition-colors ${
                            checked
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-border"
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selecionados.length > 0 && (
        <div className="mt-4 text-xs text-muted-foreground text-center">
          {selecionados.length} de {maxSelecao} selecionado{selecionados.length > 1 ? "s" : ""}
        </div>
      )}
    </div>
  );
};

export default MotivoAfastamentoStep;
