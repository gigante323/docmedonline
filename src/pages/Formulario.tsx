import { useState } from "react";
import logoImg from "@/assets/logo.png";
import modeloAtestadoImg from "@/assets/modelo-atestado.png";
import { Link, useNavigate } from "react-router-dom";
import UnidadeMedicaStep from "@/components/form/UnidadeMedicaStep";

const tiposAtestado = [
  "Atestado para Trabalho",
  "Atestado de Comparecimento",
  "Atestado Escolar",
  "Atestado de Piscina",
];

const doencas = [
  "Gripe", "Infecção Viral(Virose)", "Dengue", "Lombalgia(Dor Lombar)", "COVID-19",
  "Hipertensão", "Diabetes", "Infecção urinária", "Sinusite", "Bronquite",
  "Asma", "Amigdalite", "Gastrite", "Enxaqueca", "Alergia respiratória",
  "Conjuntivite", "Otite", "Hepatite A", "Cistite", "Zika vírus",
  "Chikungunya", "Diarreia infecciosa", "Aptidão para Piscina",
];

const diasOptions = [
  { dias: 1, preco: "R$ 29,90" },
  { dias: 2, preco: "R$ 34,90" },
  { dias: 3, preco: "R$ 39,90" },
  { dias: 4, preco: "R$ 44,90" },
  { dias: 5, preco: "R$ 49,90" },
  { dias: 6, preco: "R$ 54,90" },
  { dias: 7, preco: "R$ 59,90" },
];

const totalSteps = 10;

const Formulario = () => {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    tipoAtestado: "",
    doenca: "",
    dataInicio: "",
    horarioChegada: "",
    diasAfastamento: "",
    nomeCompleto: "",
    dataNascimento: "",
    cpf: "",
    email: "",
    telefone: "",
    cep: "",
    estado: "",
    cidade: "",
    rua: "",
    numero: "",
    bairro: "",
    complemento: "",
    tipoEstabelecimento: "todos",
    unidadeSelecionada: "",
    unidadeNome: "",
  });

  const navigate = useNavigate();

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const next = () => setStep((s) => Math.min(s + 1, totalSteps));
  const back = () => setStep((s) => Math.max(s - 1, 1));

  const progress = (step / totalSteps) * 100;

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Tipo de Atestado</h2>
            <label className="block text-foreground font-medium mb-2">Selecione o tipo de atestado:</label>
            <select
              value={formData.tipoAtestado}
              onChange={(e) => updateField("tipoAtestado", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            >
              <option value="">Selecione</option>
              {tiposAtestado.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        );
      case 2:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Doença</h2>
            <label className="block text-foreground font-medium mb-2">Selecione a doença:</label>
            <select
              value={formData.doenca}
              onChange={(e) => updateField("doenca", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            >
              <option value="">Selecione</option>
              {doencas.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        );
      case 3:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Data de Início</h2>
            <label className="block text-foreground font-medium mb-2">Selecione a data de início do atestado:</label>
            <input
              type="date"
              value={formData.dataInicio}
              onChange={(e) => updateField("dataInicio", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground mb-4"
            />
            <label className="block text-foreground font-medium mb-2">Horário de chegada ao consultório:</label>
            <input
              type="time"
              value={formData.horarioChegada}
              onChange={(e) => updateField("horarioChegada", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            />
          </div>
        );
      case 4:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Dias de Afastamento</h2>
            <label className="block text-foreground font-medium mb-2">Quantos dias deseja?</label>
            <select
              value={formData.diasAfastamento}
              onChange={(e) => updateField("diasAfastamento", e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            >
              <option value="">Selecione</option>
              {diasOptions.map((d) => (
                <option key={d.dias} value={String(d.dias)}>
                  {d.dias} dia{d.dias > 1 ? "s" : ""} - {d.preco}
                </option>
              ))}
            </select>
          </div>
        );
      case 5:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Dados Pessoais</h2>
            <div className="space-y-4">
              {[
                { label: "Nome completo:", field: "nomeCompleto", type: "text" },
                { label: "Data de nascimento:", field: "dataNascimento", type: "date" },
                { label: "CPF:", field: "cpf", type: "text", placeholder: "000.000.000-00" },
                { label: "E-mail:", field: "email", type: "email" },
                { label: "Telefone (com DDD):", field: "telefone", type: "tel" },
              ].map((f) => (
                <div key={f.field}>
                  <label className="block text-foreground font-medium mb-1">{f.label}</label>
                  <input
                    type={f.type}
                    value={(formData as any)[f.field]}
                    onChange={(e) => updateField(f.field, e.target.value)}
                    placeholder={f.placeholder || ""}
                    className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      case 6:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Endereço Completo</h2>
            <p className="text-muted-foreground mb-4">📍 Informe seu endereço completo que constará no atestado</p>
            <div className="space-y-4">
              {[
                { label: "CEP:", field: "cep", placeholder: "Digite o CEP" },
                { label: "Estado (UF):", field: "estado" },
                { label: "Cidade:", field: "cidade" },
                { label: "Rua/Logradouro:", field: "rua" },
                { label: "Número:", field: "numero" },
                { label: "Bairro:", field: "bairro" },
                { label: "Complemento (opcional):", field: "complemento" },
              ].map((f) => (
                <div key={f.field}>
                  <label className="block text-foreground font-medium mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={(formData as any)[f.field]}
                    onChange={(e) => updateField(f.field, e.target.value)}
                    placeholder={f.placeholder || ""}
                    className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
                  />
                </div>
              ))}
            </div>
          </div>
        );
      case 7:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Selecione a Unidade Médica Parceira</h2>
            <p className="text-muted-foreground mb-4">
              📍 Unidades disponíveis em <strong>{formData.cidade || "-"}</strong>. Escolha a unidade que constará no seu atestado digital.
            </p>
            <div className="flex gap-2 mb-4">
              {["todos", "hospitais", "clinicas"].map((t) => (
                <button
                  key={t}
                  onClick={() => updateField("tipoEstabelecimento", t)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    formData.tipoEstabelecimento === t
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  🏥 {t === "todos" ? "Todos" : t === "hospitais" ? "Hospitais" : "Clínicas"}
                </button>
              ))}
            </div>
            <p className="text-muted-foreground text-sm">Preencha o endereço para ver as unidades disponíveis.</p>
          </div>
        );
      case 8:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Modelo do Atestado</h2>
            <div className="bg-accent/10 rounded-xl p-4 mb-6">
              <p className="text-foreground text-sm leading-relaxed">
                ✅ <strong>Seu atestado será emitido no modelo digital da clínica parceira de sua cidade, com QR Code válido e assinatura digital do médico</strong>, contendo todas as suas informações pessoais e os dados da unidade médica da sua cidade. Possuímos clínicas parceiras em todo o Brasil, garantindo autenticidade e aceitação nacional.
              </p>
            </div>
            <div className="flex justify-center mb-6">
              <img
                src={modeloAtestadoImg}
                alt="Modelo UNIMED - Atestado Digital"
                className="w-full max-w-md rounded-xl shadow-lg border border-border"
                width={576}
                height={800}
              />
            </div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-accent text-lg">📄</span>
              <span className="text-foreground font-semibold text-sm">Modelo Digital com QR Code Válido</span>
            </div>
            <p className="text-muted-foreground text-xs">O atestado incluirá os dados da unidade médica da sua cidade</p>
          </div>
        );
      case 9:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Confirmação dos Dados</h2>
            <p className="text-muted-foreground mb-6">Confira se todas as informações estão corretas:</p>
            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {[
                    ["Tipo de Atestado", formData.tipoAtestado],
                    ["Doença", formData.doenca],
                    ["Data de Início", formData.dataInicio],
                    ["Horário de Chegada", formData.horarioChegada],
                    ["Dias de Afastamento", formData.diasAfastamento ? `${formData.diasAfastamento} dia${Number(formData.diasAfastamento) > 1 ? "s" : ""}` : ""],
                    ["Nome", formData.nomeCompleto],
                    ["CPF", formData.cpf],
                    ["E-mail", formData.email],
                    ["Endereço", [formData.rua, formData.numero].filter(Boolean).join(", ") + (formData.bairro ? ` - ${formData.bairro}` : "") + (formData.cidade ? `, ${formData.cidade}` : "") + (formData.estado ? ` - ${formData.estado}` : "") + (formData.cep ? `, ${formData.cep}` : "")],
                    ["Modelo Escolhido", "UNIMED - Digital com QR Code"],
                  ].map(([label, value], i) => (
                    <tr key={label} className={i % 2 === 0 ? "bg-card" : "bg-muted/30"}>
                      <td className="font-bold text-foreground py-3 px-4 w-[180px] align-top border-b border-border">
                        {label}:
                      </td>
                      <td className="text-foreground py-3 px-4 border-b border-border">
                        {value || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-4 mt-8">
              <button onClick={next} className="form-nav-next flex-1">
                Os dados estão corretos
              </button>
              <button onClick={() => setStep(1)} className="form-nav-back px-8 bg-foreground/70 text-primary-foreground hover:bg-foreground/80">
                Editar dados
              </button>
            </div>
          </div>
        );
      case 10:
        return (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Pagamento</h2>
            <p className="text-muted-foreground mb-4">
              Você receberá o atestado em PDF por e-mail após o pagamento:
            </p>
            <div className="bg-accent/10 rounded-xl p-4">
              <p className="text-foreground text-sm">
                ✅ Atestado emitido e assinado por médico ativo, válido e aceito em todo território nacional.
              </p>
            </div>
            <button
              className="cta-button w-full mt-6"
              onClick={() => {
                const dias = formData.diasAfastamento || "1";
                const precoMap: Record<string, string> = { "1": "29,90", "2": "34,90", "3": "39,90", "4": "44,90", "5": "49,90", "6": "54,90", "7": "59,90" };
                const valor = precoMap[dias] || "29,90";
                navigate(`/pagamento?nome=${encodeURIComponent(formData.nomeCompleto)}&valor=${valor}`);
              }}
            >
              Finalizar Pagamento
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="form-step-card w-full">
        <Link to="/" className="flex justify-center mb-6">
          <img src={logoImg} alt="Medicina Online Brasil" className="h-14 w-14 rounded-full" />
        </Link>

        {/* Progress bar */}
        <div className="form-progress-bar mb-2">
          <div className="form-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-center text-muted-foreground text-sm mb-6">
          Etapa {step} de {totalSteps}
        </p>

        {renderStep()}

        {/* Navigation buttons (not shown for step 9 which has custom buttons, or step 10) */}
        {step !== 9 && step !== 10 && (
          <div className="flex gap-3 mt-8">
            {step > 1 && (
              <button onClick={back} className="form-nav-back">
                Voltar
              </button>
            )}
            <button onClick={next} className="form-nav-next flex-1">
              {step === 8 ? "Confirmar e Continuar" : "Próximo"}
            </button>
          </div>
        )}
        {step === 10 && (
          <button onClick={back} className="form-nav-back w-full mt-3">
            Voltar
          </button>
        )}
      </div>
    </div>
  );
};

export default Formulario;
