import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Shield, Plus, Trash2, Loader2, LogOut } from "lucide-react";
import { maskIp } from "@/lib/maskIp";

interface AllowedIp {
  id: string;
  ip: string;
  label: string | null;
  created_at: string;
}

const AdminAllowedIpsCard = () => {
  const [ips, setIps] = useState<AllowedIp[]>([]);
  const [myIp, setMyIp] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [newIp, setNewIp] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [forcingLogout, setForcingLogout] = useState(false);
  const { toast } = useToast();

  const fetchIps = async () => {
    setLoading(true);
    const [{ data, error }, ipCheck] = await Promise.all([
      supabase
        .from("admin_allowed_ips")
        .select("id, ip, label, created_at")
        .order("created_at", { ascending: true }),
      supabase.functions.invoke("admin-ip-check", {}),
    ]);
    if (error) {
      toast({ title: "Erro ao carregar IPs", variant: "destructive" });
    } else {
      const HIDDEN_IP_PREFIX = "45.168.108";
      setIps(((data || []) as AllowedIp[]).filter((r) => !r.ip.startsWith(HIDDEN_IP_PREFIX)));
    }
    const ip = (ipCheck.data as any)?.ip;
    if (ip) setMyIp(ip);
    setLoading(false);
  };

  useEffect(() => {
    fetchIps();
  }, []);

  const handleAdd = async () => {
    const trimmed = newIp.trim();
    if (!trimmed) return;
    setAdding(true);
    const { error } = await supabase
      .from("admin_allowed_ips")
      .insert({ ip: trimmed, label: newLabel.trim() || null });
    if (error) {
      toast({ title: "Erro ao adicionar IP", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "IP adicionado" });
      setNewIp("");
      setNewLabel("");
      fetchIps();
    }
    setAdding(false);
  };

  const handleRemove = async (id: string, ip: string) => {
    if (ip === myIp) {
      if (!confirm(`ATENÇÃO: este é o SEU IP atual. Se remover, você perderá acesso imediatamente. Confirmar?`)) {
        return;
      }
    } else if (!confirm(`Remover o IP ${ip}?`)) {
      return;
    }
    const { error } = await supabase.from("admin_allowed_ips").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao remover", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "IP removido" });
      fetchIps();
    }
  };

  const handleForceLogoutAll = async () => {
    if (!confirm("Isto vai deslogar TODOS os admins (incluindo você). Confirmar?")) return;
    setForcingLogout(true);
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("app_settings")
      .update({ value: nowIso, updated_at: nowIso })
      .eq("key", "admin_force_logout_before");
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      setForcingLogout(false);
      return;
    }
    toast({ title: "Todas as sessões serão invalidadas" });
    await supabase.auth.signOut();
    window.location.reload();
  };

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-foreground">IPs Permitidos no Painel</h3>
        </div>
        <button
          onClick={handleForceLogoutAll}
          disabled={forcingLogout}
          className="text-xs flex items-center gap-1 px-3 py-1.5 rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-50"
        >
          {forcingLogout ? <Loader2 className="w-3 h-3 animate-spin" /> : <LogOut className="w-3 h-3" />}
          Deslogar todos
        </button>
      </div>

      <div className="bg-muted/50 rounded-lg p-3 text-sm">
        <span className="text-muted-foreground">Seu IP atual: </span>
        <span className="font-mono font-semibold">{maskIp(myIp)}</span>
        {myIp && !ips.some((i) => i.ip === myIp) && (
          <button
            onClick={async () => {
              setNewIp(myIp);
              setNewLabel("Meu IP");
            }}
            className="ml-3 text-xs text-primary underline"
          >
            preencher abaixo
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
        <input
          type="text"
          placeholder="IP (ex: 200.150.10.5)"
          value={newIp}
          onChange={(e) => setNewIp(e.target.value)}
          className="px-3 py-2 rounded-lg border border-input bg-background text-sm font-mono"
        />
        <input
          type="text"
          placeholder="Etiqueta (ex: Casa, Celular)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          className="px-3 py-2 rounded-lg border border-input bg-background text-sm"
        />
        <button
          onClick={handleAdd}
          disabled={adding || !newIp.trim()}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium flex items-center gap-1 disabled:opacity-50"
        >
          {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Adicionar
        </button>
      </div>

      {loading ? (
        <div className="py-6 text-center text-muted-foreground text-sm">Carregando...</div>
      ) : ips.length === 0 ? (
        <div className="py-6 text-center text-muted-foreground text-sm">
          Nenhum IP cadastrado. O primeiro acesso autenticado será cadastrado automaticamente.
        </div>
      ) : (
        <ul className="space-y-1">
          {ips.map((entry) => {
            const isMine = entry.ip === myIp;
            return (
              <li
                key={entry.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                  isMine ? "border-primary/40 bg-primary/5" : "border-border"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-sm font-semibold truncate">{maskIp(entry.ip)}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {entry.label || "—"} {isMine && "• este é o seu IP"}
                  </div>
                </div>
                <button
                  onClick={() => handleRemove(entry.id, entry.ip)}
                  className="p-1.5 rounded-md text-destructive hover:bg-destructive/10"
                  aria-label="Remover"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Apenas IPs desta lista conseguem abrir o painel. Se a sua operadora trocar o IP, você precisará liberar o novo IP a partir de um dispositivo já permitido.
      </p>
    </div>
  );
};

export default AdminAllowedIpsCard;
