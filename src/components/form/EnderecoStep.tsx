import { useState, useCallback } from "react";

interface EnderecoData {
  cep: string;
  estado: string;
  cidade: string;
  rua: string;
  numero: string;
  bairro: string;
  complemento: string;
}

interface Props {
  formData: EnderecoData;
  updateField: (field: string, value: string) => void;
}

const formatCep = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return digits;
};

const EnderecoStep = ({ formData, updateField }: Props) => {
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState("");

  const fetchCep = useCallback(async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;

    setCepLoading(true);
    setCepError("");

    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();

      if (data.erro) {
        setCepError("CEP não encontrado. Verifique e tente novamente.");
        return;
      }

      updateField("rua", data.logradouro || "");
      updateField("bairro", data.bairro || "");
      updateField("cidade", data.localidade || "");
      updateField("estado", data.uf || "");
      updateField("complemento", data.complemento || "");
    } catch {
      setCepError("Erro ao buscar CEP. Verifique sua conexão.");
    } finally {
      setCepLoading(false);
    }
  }, [updateField]);

  const handleCepChange = (value: string) => {
    const formatted = formatCep(value);
    updateField("cep", formatted);

    const digits = formatted.replace(/\D/g, "");
    if (digits.length === 8) {
      fetchCep(digits);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground mb-4">Endereço Completo</h2>
      <p className="text-muted-foreground mb-4">📍 Informe seu CEP para preencher automaticamente</p>
      <div className="space-y-4">
        {/* CEP field with auto-fetch */}
        <div>
          <label className="block text-foreground font-medium mb-1">CEP:</label>
          <div className="relative">
            <input
              type="text"
              value={formData.cep}
              onChange={(e) => handleCepChange(e.target.value)}
              placeholder="00000-000"
              maxLength={9}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            />
            {cepLoading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
          {cepError && (
            <p className="text-destructive text-sm mt-1">{cepError}</p>
          )}
        </div>

        {/* Auto-filled fields */}
        {[
          { label: "Estado (UF):", field: "estado" },
          { label: "Cidade:", field: "cidade" },
          { label: "Rua/Logradouro:", field: "rua" },
          { label: "Bairro:", field: "bairro" },
        ].map((f) => (
          <div key={f.field}>
            <label className="block text-foreground font-medium mb-1">{f.label}</label>
            <input
              type="text"
              value={(formData as unknown as Record<string, string>)[f.field]}
              onChange={(e) => updateField(f.field, e.target.value)}
              className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
            />
          </div>
        ))}

        {/* Número - manual */}
        <div>
          <label className="block text-foreground font-medium mb-1">Número:</label>
          <input
            type="text"
            value={formData.numero}
            onChange={(e) => updateField("numero", e.target.value)}
            className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
          />
        </div>

        {/* Complemento - manual */}
        <div>
          <label className="block text-foreground font-medium mb-1">Complemento (opcional):</label>
          <input
            type="text"
            value={formData.complemento}
            onChange={(e) => updateField("complemento", e.target.value)}
            className="w-full border border-input rounded-lg p-3 bg-card text-foreground"
          />
        </div>
      </div>
    </div>
  );
};

export default EnderecoStep;
