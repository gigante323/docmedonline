/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef, useCallback } from "react";

const GOOGLE_MAPS_API_KEY = "AIzaSyAxrWq0QGLfUOq2iijbWxZ5phTtSltnJk8";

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

let scriptLoaded = false;
let scriptLoading = false;
const loadCallbacks: (() => void)[] = [];

function loadGoogleMapsScript(): Promise<void> {
  if (scriptLoaded && (window as any).google?.maps) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (scriptLoading) {
      loadCallbacks.push(resolve);
      return;
    }
    scriptLoading = true;
    const timeout = setTimeout(() => {
      scriptLoading = false;
      reject(new Error("Timeout ao carregar Google Maps"));
    }, 15000);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
    script.async = true;
    script.onload = () => {
      clearTimeout(timeout);
      scriptLoaded = true;
      scriptLoading = false;
      resolve();
      loadCallbacks.forEach((cb) => cb());
      loadCallbacks.length = 0;
    };
    script.onerror = () => {
      clearTimeout(timeout);
      scriptLoading = false;
      reject(new Error("Erro ao carregar Google Maps"));
    };
    document.head.appendChild(script);
  });
}

const UnidadeMedicaStep = ({ cidade, estado, cep, onSelect, selected }: Props) => {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const mapRef = useRef<HTMLDivElement>(null);

  const searchUnidades = useCallback(async () => {
    if (!cidade && !cep) {
      setError("Preencha o endereço para ver as unidades disponíveis.");
      return;
    }

    setLoading(true);
    setError("");
    setUnidades([]);

    try {
      await loadGoogleMapsScript();

      const google = (window as any).google;
      const query = `Unimed ${cidade || ""} ${estado || ""}`.trim();

      // Try new Place API first (searchByText)
      if (google.maps.places.Place && google.maps.places.Place.searchByText) {
        try {
          const { places } = await google.maps.places.Place.searchByText({
            textQuery: query,
            fields: ["displayName", "formattedAddress", "id"],
            maxResultCount: 10,
          });

          if (places && places.length > 0) {
            const found: Unidade[] = places.map((p: any) => ({
              name: p.displayName || "Unidade Unimed",
              address: p.formattedAddress || "",
              placeId: p.id || "",
            }));
            setUnidades(found);
            setLoading(false);
            return;
          }
        } catch (newApiErr) {
          console.log("New Places API failed, falling back to legacy:", newApiErr);
        }
      }

      // Fallback to legacy PlacesService
      const map = new google.maps.Map(mapRef.current!, {
        center: { lat: -15.7801, lng: -47.9292 },
        zoom: 12,
      });

      const service = new google.maps.places.PlacesService(map);

      const searchTimeout = setTimeout(() => {
        setLoading(false);
        setError("A busca demorou muito. Verifique sua conexão e tente novamente.");
      }, 15000);

      service.textSearch(
        { query, type: "health" },
        (results: any[], status: string) => {
          clearTimeout(searchTimeout);
          setLoading(false);
          if (status === google.maps.places.PlacesServiceStatus.OK && results) {
            const found: Unidade[] = results.slice(0, 10).map((r: any) => ({
              name: r.name || "Unidade Unimed",
              address: r.formatted_address || "",
              placeId: r.place_id || "",
            }));
            setUnidades(found);
            if (found.length === 0) setError("Nenhuma unidade encontrada na sua região.");
          } else {
            setError("Nenhuma unidade encontrada na sua região.");
          }
        }
      );
    } catch {
      setLoading(false);
      setError("Erro ao buscar unidades. Tente novamente.");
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

      {/* Hidden map container for legacy PlacesService fallback */}
      <div ref={mapRef} style={{ width: 0, height: 0, overflow: "hidden" }} />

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
