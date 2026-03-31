import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Unidade {
  name: string;
  address: string;
  placeId: string;
}

interface Props {
  cidade: string;
  estado: string;
  cep: string;
  onSelect: (unidade: Unidade) => void;
  selected?: string;
}

const UnidadeMedicaStep = ({ cidade, estado, cep, onSelect, selected }: Props) => {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const searchUnidades = useCallback(async () => {
    if (!cidade && !cep) {
      setError("Preencha o endereço para ver as unidades disponíveis.");
      return;
    }

    setLoading(true);
    setError("");
    setUnidades([]);

    try {
      const query = `Unimed ${cidade || ""} ${estado || ""}`.trim();

      const { data, error: fnError } = await supabase.functions.invoke("search-places", {
        body: { query },
      });

      if (fnError) {
        console.error("Edge function error:", fnError);
        setError("Erro ao buscar unidades. Tente novamente.");
        setLoading(false);
        return;
      }

      const results: Unidade[] = data?.results || [];
      setUnidades(results);
      if (results.length === 0) {
        setError("Nenhuma unidade encontrada na sua região.");
      }
    } catch (err) {
      console.error("Search error:", err);
      setError("Erro ao buscar unidades. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }, [cidade, estado, cep]);

  useEffect(() => {
    searchUnidades();
  }, [searchUnidades]);

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground mb-4">
        Selecione a Unidade Médica Parceira
      </h2>
      <p className="text-muted-foreground mb-4">
        📍 Unidades disponíveis em <strong>{cidade || "-"}</strong>. Escolha a unidade que constará no seu atestado digital.
      </p>

      {loading && (
        <div className="flex items-center gap-2 text-muted-foreground py-8 justify-center">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Buscando unidades...
        </div>
      )}

      {error && !loading && (
        <p className="text-muted-foreground text-sm py-4">{error}</p>
      )}

      {!loading && unidades.length > 0 && (
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
          {unidades.map((u) => (
            <button
              key={u.placeId}
              onClick={() => onSelect(u)}
              className={`w-full text-left p-4 rounded-xl border transition-colors ${
                selected === u.placeId
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:border-primary/50"
              }`}
            >
              <p className="font-semibold text-foreground text-sm">{u.name}</p>
              <p className="text-muted-foreground text-xs mt-1">{u.address}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default UnidadeMedicaStep;
