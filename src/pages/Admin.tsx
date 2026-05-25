import { useState, useEffect, useRef, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardList, FileText, LogOut, Settings, LayoutDashboard, Moon, Sun, ShieldCheck } from "lucide-react";
import logoImg from "@/assets/logo.png";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";
import AdminDocumentsTab from "@/components/admin/AdminDocumentsTab";
import AdminSettingsTab from "@/components/admin/AdminSettingsTab";
import AdminDashboardTab from "@/components/admin/AdminDashboardTab";
import AdminAuditTab from "@/components/admin/AdminAuditTab";
import AdminLogin from "@/components/admin/AdminLogin";
import { maskIp } from "@/lib/maskIp";

const SALE_SOUND_URL = "https://cdn.pixabay.com/audio/2022/03/10/audio_c9b59f5868.mp3";

const playSaleSound = () => {
  try {
    const audio = new Audio(SALE_SOUND_URL);
    audio.volume = 0.7;
    audio.play().catch(() => {});
  } catch {}
};

const Admin = () => {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [ipBlocked, setIpBlocked] = useState(false);
  const [callerIp, setCallerIp] = useState<string>("");
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin-dark-mode") === "true";
    }
    return false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("admin-dark-mode", String(darkMode));
  }, [darkMode]);

  // IP allow-list + session freshness check
  const verifyIpAndSession = async (s: any): Promise<boolean> => {
    // 1) Check caller IP against allow-list
    const { data: ipData } = await supabase.functions.invoke("admin-ip-check", {});
    if (ipData?.ip) setCallerIp(ipData.ip);
    if (ipData && ipData.allowed === false) {
      setIpBlocked(true);
      if (s) await supabase.auth.signOut();
      return false;
    }
    setIpBlocked(false);

    // 2) Force-logout sessions older than `admin_force_logout_before`
    if (s?.user) {
      const { data: setting } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "admin_force_logout_before")
        .maybeSingle();
      const cutoff = setting?.value ? new Date(setting.value).getTime() : 0;
      const issuedAt = (s as any)?.user?.last_sign_in_at
        ? new Date((s as any).user.last_sign_in_at).getTime()
        : 0;
      if (cutoff && issuedAt && issuedAt < cutoff) {
        await supabase.auth.signOut();
        return false;
      }
    }
    return true;
  };

  const verifyAccess = async (s: any) => {
    const ipOk = await verifyIpAndSession(s);
    if (!ipOk) {
      setHasAccess(false);
      return;
    }
    if (!s?.user) {
      setHasAccess(false);
      return;
    }
    const [adminRes, vercelRes] = await Promise.all([
      supabase.rpc("has_role", { _user_id: s.user.id, _role: "admin" }),
      supabase.rpc("has_role", { _user_id: s.user.id, _role: "vercel_admin" }),
    ]);
    // If both RPC calls errored (network issue), don't kick the user out —
    // keep current access state and let them retry. Only deny when we have a
    // clean response that explicitly says "not an admin".
    if (adminRes.error && vercelRes.error) {
      console.warn("[Admin] has_role RPC errors:", adminRes.error, vercelRes.error);
      return;
    }
    const allowed = (!adminRes.error && !!adminRes.data) || (!vercelRes.error && !!vercelRes.data);
    setHasAccess(allowed);
    if (!allowed) {
      toast.error("Acesso negado. Esta conta não tem permissão de administrador.");
      await supabase.auth.signOut();
    }

  };

  useEffect(() => {
    let cancelled = false;

    const runVerify = async (s: any) => {
      try {
        await verifyAccess(s);
      } catch (e) {
        console.warn("[Admin] verifyAccess failed:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    // Hard safety: never keep the screen in "Carregando" for more than 3s
    const hardTimeout = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 3000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      // Defer Supabase calls out of the auth callback to avoid deadlocks
      setTimeout(() => runVerify(session), 0);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      runVerify(session);
    }).catch((e) => {
      console.warn("[Admin] getSession failed:", e);
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      clearTimeout(hardTimeout);
      subscription.unsubscribe();
    };
  }, []);



  // Track known order IDs to avoid duplicate notifications on initial load
  const knownOrderIds = useRef<Set<string>>(new Set());
  const initialLoadDone = useRef(false);

  useEffect(() => {
    if (!session) return;

    // Load existing order IDs first (apenas main)
    supabase.from("orders").select("id").eq("source", "main").then(({ data }) => {
      if (data) {
        data.forEach((o) => knownOrderIds.current.add(o.id));
      }
      initialLoadDone.current = true;
    });

    const channel = supabase
      .channel("admin-global-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          if (!initialLoadDone.current) return;
          const order = payload.new as any;
          if (order.source !== "main") return;
          knownOrderIds.current.add(order.id);
          toast.info(`🆕 Novo pedido!`, {
            description: `${order.nome_completo} — R$ ${Number(order.valor).toFixed(2).replace(".", ",")}`,
            duration: 8000,
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        (payload) => {
          if (!initialLoadDone.current) return;
          const order = payload.new as any;
          const old = payload.old as any;
          if (order.source !== "main") return;

          if (order.status === "paid" && old.status !== "paid") {
            toast.success(`💰 Pagamento confirmado!`, {
              description: `${order.nome_completo} — R$ ${Number(order.valor).toFixed(2).replace(".", ",")}`,
              duration: 8000,
            });
            playSaleSound();
          }

          if (order.status === "completed" && old.status !== "completed") {
            toast.success(`✅ Venda aprovada!`, {
              description: `${order.nome_completo} — R$ ${Number(order.valor).toFixed(2).replace(".", ",")}`,
              duration: 8000,
            });
            playSaleSound();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (ipBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-md w-full bg-card border border-destructive/40 rounded-xl p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold text-destructive">Acesso bloqueado</h1>
          <p className="text-muted-foreground">
            Este endereço de IP não tem permissão para acessar o painel administrativo.
          </p>
          <div className="bg-muted rounded-lg p-3 text-sm">
            <span className="text-muted-foreground">Seu IP: </span>
            <span className="font-mono font-semibold">{maskIp(callerIp)}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Para liberar esse IP, acesse o painel por um IP já autorizado e
            adicione-o na aba "Configurações → IPs Permitidos".
          </p>
        </div>
      </div>
    );
  }

  if (!session || hasAccess === false) {
    return <AdminLogin onLogin={() => {}} />;
  }


  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary py-4 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Justmed" className="h-9 w-9 rounded-lg" />
          <h1 className="text-primary-foreground font-bold text-lg tracking-wide">
            Painel Administrativo
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDarkMode(!darkMode)}
            className="text-primary-foreground hover:text-primary-foreground/80"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="text-primary-foreground hover:text-primary-foreground/80">
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4" />
              Pedidos
            </TabsTrigger>
            <TabsTrigger value="documents" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Documentos
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Configurações
            </TabsTrigger>
            <TabsTrigger value="audit" className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Auditoria
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <AdminDashboardTab sourceFilter="main" />
          </TabsContent>

          <TabsContent value="orders">
            <AdminOrdersTab sourceFilter="main" />
          </TabsContent>

          <TabsContent value="documents">
            <AdminDocumentsTab sourceFilter="main" />
          </TabsContent>

          <TabsContent value="settings">
            <AdminSettingsTab />
          </TabsContent>

          <TabsContent value="audit">
            <AdminAuditTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Admin;
