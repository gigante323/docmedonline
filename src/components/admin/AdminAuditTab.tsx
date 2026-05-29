import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Loader2, RefreshCw, Shield, Search } from "lucide-react";
import { toast } from "sonner";
import { maskIp } from "@/lib/maskIp";

interface AuditLog {
  id: string;
  order_id: string | null;
  action: string;
  changed_by: string | null;
  client_ip: string | null;
  user_agent: string | null;
  old_data: any;
  new_data: any;
  created_at: string;
}

const formatDateTime = (d: string) => {
  try {
    const fmt = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    return fmt.format(new Date(d));
  } catch {
    return d;
  }
};

const actionLabel = (a: string) => {
  if (a === "INSERT") return { label: "Criação", color: "bg-green-500" };
  if (a === "UPDATE") return { label: "Alteração", color: "bg-blue-500" };
  if (a === "DELETE") return { label: "Exclusão", color: "bg-red-500" };
  return { label: a, color: "bg-gray-500" };
};

const AdminAuditTab = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [myIp, setMyIp] = useState<string>("");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    // Mostrar apenas ações de administradores autenticados (changed_by != null).
    // IPs/ações de clientes que criaram pedidos NÃO aparecem no painel.
    const { data, error } = await supabase
      .from("order_audit_logs")
      .select("*")
      .not("changed_by", "is", null)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) {
      toast.error("Erro ao carregar auditoria: " + error.message);
    } else {
      setLogs((data || []) as AuditLog[]);
    }
    setLoading(false);
  };


  const fetchMyIp = async () => {
    try {
      const r = await fetch("https://api.ipify.org?format=json");
      const j = await r.json();
      setMyIp(j.ip || "");
    } catch {
      setMyIp("");
    }
  };

  useEffect(() => {
    fetchLogs();
    fetchMyIp();

    const channel = supabase
      .channel("audit-logs-rt")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_audit_logs" },
        (payload) => {
          const log = payload.new as AuditLog;
          // Ignora eventos de clientes (sem changed_by). Só ações de admin.
          if (!log.changed_by) return;
          setLogs((prev) => [log, ...prev].slice(0, 500));
        }
      )
      .subscribe();


    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const HIDDEN_IP_PREFIX = "45.168.108";
  const filtered = logs.filter((l) => {
    if ((l.client_ip || "").startsWith(HIDDEN_IP_PREFIX)) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (l.client_ip || "").toLowerCase().includes(s) ||
      (l.changed_by || "").toLowerCase().includes(s) ||
      (l.order_id || "").toLowerCase().includes(s) ||
      l.action.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold">Auditoria de Pedidos</h2>
        </div>
        <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span className="ml-2">Atualizar</span>
        </Button>
      </div>

      <Card className="p-4 bg-muted/30">
        <div className="text-sm">
          <span className="text-muted-foreground">Seu IP atual: </span>
          <span className="font-mono font-semibold">{maskIp(myIp)}</span>
          <span className="text-muted-foreground ml-3">
            • Linhas destacadas em vermelho indicam IP diferente do seu.
          </span>
        </div>
      </Card>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Filtrar por IP, usuário, pedido ou ação..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading && logs.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          Nenhum registro de auditoria{search ? " para esse filtro" : ""}. Alterações futuras nos pedidos serão registradas aqui automaticamente.
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((log) => {
            const meta = actionLabel(log.action);
            const isDifferentIp = myIp && log.client_ip && log.client_ip !== myIp;
            const isExpanded = expanded === log.id;
            return (
              <Card
                key={log.id}
                className={`p-4 cursor-pointer transition ${
                  isDifferentIp ? "border-destructive/60 bg-destructive/5" : ""
                }`}
                onClick={() => setExpanded(isExpanded ? null : log.id)}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={`${meta.color} text-white`}>{meta.label}</Badge>
                      <span className="text-sm font-medium">{formatDateTime(log.created_at)}</span>
                      {isDifferentIp && (
                        <Badge variant="destructive" className="text-[10px]">IP DIFERENTE DO SEU</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1">
                      <div>
                        <span className="font-semibold">IP:</span>{" "}
                        <span className="font-mono">{maskIp(log.client_ip)}</span>
                      </div>
                      <div className="truncate">
                        <span className="font-semibold">Usuário:</span>{" "}
                        <span className="font-mono">{log.changed_by || "—"}</span>
                      </div>
                      <div className="truncate">
                        <span className="font-semibold">Pedido:</span>{" "}
                        <span className="font-mono">{log.order_id || "—"}</span>
                      </div>
                      <div className="truncate">
                        <span className="font-semibold">User-Agent:</span>{" "}
                        <span className="font-mono">{log.user_agent || "—"}</span>
                      </div>
                    </div>
                  </div>
                </div>
                {isExpanded && (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="font-semibold mb-1 text-muted-foreground">Dados anteriores</div>
                      <pre className="bg-muted p-2 rounded overflow-auto max-h-64">
                        {log.old_data ? JSON.stringify(log.old_data, null, 2) : "—"}
                      </pre>
                    </div>
                    <div>
                      <div className="font-semibold mb-1 text-muted-foreground">Dados novos</div>
                      <pre className="bg-muted p-2 rounded overflow-auto max-h-64">
                        {log.new_data ? JSON.stringify(log.new_data, null, 2) : "—"}
                      </pre>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminAuditTab;
