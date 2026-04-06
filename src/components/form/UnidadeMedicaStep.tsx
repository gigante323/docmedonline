import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Unidade {
  name: string;
  address: string;
  placeId: string;
  rating: number;
  userRatingsTotal: number;
  phone: string;
  category: string;
  lat: number;
  lng: number;
}

interface Props {
  cidade: string;
  estado: string;
  cep: string;
  onSelect: (unidade: { name: string; address: string; placeId: string }) => void;
  selected?: string;
}

type FilterType = "todos" | "hospital" | "clinica";

function calcDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const UnidadeMedicaStep = ({ cidade, estado, cep, onSelect, selected }: Props) => {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterType>("todos");
  const [showAll, setShowAll] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Try to get user location for distance calculation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {} // silently fail
      );
    }
  }, []);

  const searchUnidades = useCallback(async () => {
    if (!cidade && !cep) {
      setError("Preencha o endereço para ver as unidades disponíveis.");
      return;
    }

    setLoading(true);
    setError("");
    setUnidades([]);
    setShowAll(false);

    try {
      const location = `${cidade || ""} ${estado || ""}`.trim();
      const queries = [
        `hospital ${location}`,
        `hospital público ${location}`,
        `hospital Unimed ${location}`,
        `hospital Hapvida ${location}`,
        `UPA pronto atendimento ${location}`,
      ];

      const results: Unidade[] = [];
      const seenIds = new Set<string>();

      const responses = await Promise.all(
        queries.map((query) =>
          supabase.functions.invoke("search-places", { body: { query, type: "hospital" } })
        )
      );

      for (const { data, error: fnError } of responses) {
        if (fnError || !data?.results) continue;
        for (const u of data.results as Unidade[]) {
          if (!seenIds.has(u.placeId)) {
            seenIds.add(u.placeId);
            results.push(u);
          }
        }
      }

      // Sort by distance if user location available, otherwise by rating
      if (userLocation) {
        results.sort(
          (a, b) =>
            calcDistance(userLocation.lat, userLocation.lng, a.lat, a.lng) -
            calcDistance(userLocation.lat, userLocation.lng, b.lat, b.lng)
        );
      } else {
        results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      }

      setUnidades(results);
      if (results.length === 0) {
        setError("Nenhuma unidade encontrada na sua região.");
      }
    } catch {
      setError("Erro ao buscar unidades. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }, [cidade, estado, cep, userLocation]);

  useEffect(() => {
    searchUnidades();
  }, [searchUnidades]);

  const filtered = filter === "todos"
    ? unidades
    : unidades.filter((u) => u.category === filter);

  const INITIAL_SHOW = 5;
  const visible = showAll ? filtered : filtered.slice(0, INITIAL_SHOW);
  const remaining = filtered.length - INITIAL_SHOW;

  return (
    <div>
      <h2 className="text-2xl font-bold text-foreground mb-4">
        Selecione a Unidade Médica Parceira
      </h2>
      <p className="text-muted-foreground mb-4">
        📍 Unidades disponíveis em <strong>{cidade || "-"} - {estado || ""}</strong>. Escolha a unidade que constará no seu atestado digital.
      </p>

      {/* Filter tabs */}
      <div className="mb-4">
        <p className="text-foreground font-medium text-sm mb-2">Tipo de estabelecimento:</p>
        <div className="flex gap-2 flex-wrap">
          {([
            { key: "todos", label: "🏥 Todos" },
            { key: "hospital", label: "🏥 Hospitais" },
            { key: "clinica", label: "🏥 Clínicas" },
          ] as const).map((t) => (
            <button
              key={t.key}
              onClick={() => { setFilter(t.key); setShowAll(false); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === t.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-muted-foreground py-8 justify-center">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Buscando unidades...
        </div>
      )}

      {error && !loading && (
        <p className="text-muted-foreground text-sm py-4">{error}</p>
      )}

      {!loading && filtered.length === 0 && unidades.length > 0 && (
        <p className="text-muted-foreground text-sm py-4">
          Nenhuma unidade do tipo "{filter === "hospital" ? "Hospital" : "Clínica"}" encontrada. Tente o filtro "Todos".
        </p>
      )}

      {!loading && filtered.length > 0 && (
        <>
          <p className="text-muted-foreground text-sm mb-3">
            {filtered.length} unidade{filtered.length !== 1 ? "s" : ""} encontrada{filtered.length !== 1 ? "s" : ""}:
          </p>
          <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
            {visible.map((u) => {
              const dist = userLocation
                ? calcDistance(userLocation.lat, userLocation.lng, u.lat, u.lng)
                : null;

              return (
                <button
                  key={u.placeId}
                  onClick={() => onSelect({ name: u.name, address: u.address, placeId: u.placeId })}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    selected === u.placeId
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <p className="font-semibold text-foreground text-sm">{u.name}</p>
                  <p className="text-muted-foreground text-xs mt-1">📍 {u.address}</p>
                  <div className="flex flex-wrap gap-3 mt-2">
                    {u.phone && (
                      <span className="text-muted-foreground text-xs">📞 {u.phone}</span>
                    )}
                    {dist !== null && (
                      <span className="text-muted-foreground text-xs">📏 {dist.toFixed(1)} km</span>
                    )}
                    {u.rating > 0 && (
                      <span className="text-muted-foreground text-xs">⭐ {u.rating.toFixed(1)}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {!showAll && remaining > 0 && (
            <button
              onClick={() => setShowAll(true)}
              className="w-full mt-3 py-3 rounded-xl border border-border bg-card text-primary font-medium text-sm hover:bg-primary/5 transition-colors"
            >
              Ver Mais Resultados ({remaining} restantes)
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default UnidadeMedicaStep;
