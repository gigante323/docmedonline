import { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardList, FileText, LogOut, LayoutDashboard, Moon, Sun } from "lucide-react";
import logoImg from "@/assets/logo.png";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";
import AdminDocumentsTab from "@/components/admin/AdminDocumentsTab";
import AdminDashboardTab from "@/components/admin/AdminDashboardTab";
import AdminVercelLogin from "@/components/admin/AdminVercelLogin";

const SOURCE = "vercel";
const SALE_SOUND_URL = "https://cdn.pixabay.com/audio/2022/03/10/audio_c9b59f5868.mp3";

const playSaleSound = () => {
  try {
    const audio = new Audio(SALE_SOUND_URL);
    audio.volume = 0.7;
    audio.play().catch(() => {});
  } catch {}
};

const AdminVercel = () => {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin-vercel-dark-mode") === "true";
    }
    return false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("admin-vercel-dark-mode", String(darkMode));
  }, [darkMode]);

  // Verifica papel no backend sempre que a sessão muda
  const verifyAccess = async (s: any) => {
    if (!s?.user) {
      setHasAccess(false);
      return;
    }
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: s.user.id,
      _role: "vercel_admin",
    });
    setHasAccess(!error && !!data);
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      verifyAccess(s).finally(() => setLoading(false));
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      verifyAccess(s).finally(() => setLoading(false));
    });

    return () => subscription.unsubscribe();
  }, []);

  const knownOrderIds = useRef<Set<string>>(new Set());
  const initialLoadDone = useRef(false);

  useEffect(() => {
    if (!session) return;

    supabase.from("orders").select("id").eq("source", SOURCE).then(({ data }) => {
      if (data) data.forEach((o) => knownOrderIds.current.add(o.id));
      initialLoadDone.current = true;
    });

    const channel = supabase
      .channel("admin-vercel-global-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          if (!initialLoadDone.current) return;
          const order = payload.new as any;
          if (order.source !== SOURCE) return;
          knownOrderIds.current.add(order.id);
          toast.info(`🆕 Novo pedido (Vercel)!`, {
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
          if (order.source !== SOURCE) return;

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
    sessionStorage.removeItem("admin_vercel_authorized");
    setSession(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  // Require both Supabase session AND a local "vercel admin" gate
  const vercelAuthorized =
    typeof window !== "undefined" &&
    sessionStorage.getItem("admin_vercel_authorized") === "true";

  if (!session || !vercelAuthorized) {
    return <AdminVercelLogin onLogin={() => setSession((s: any) => s)} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary py-4 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="DocMed Online" className="h-9 w-9 rounded-lg" />
          <h1 className="text-primary-foreground font-bold text-lg tracking-wide">
            Painel Vercel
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
          </TabsList>

          <TabsContent value="dashboard">
            <AdminDashboardTab sourceFilter={SOURCE} />
          </TabsContent>

          <TabsContent value="orders">
            <AdminOrdersTab sourceFilter={SOURCE} />
          </TabsContent>

          <TabsContent value="documents">
            <AdminDocumentsTab sourceFilter={SOURCE} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminVercel;
