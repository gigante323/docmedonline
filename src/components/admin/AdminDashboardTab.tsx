import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, ShoppingCart, CheckCircle, XCircle, Clock, TrendingUp } from "lucide-react";

type OrderStats = {
  totalRevenue: number;
  totalOrders: number;
  approvedOrders: number;
  rejectedOrders: number;
  pendingOrders: number;
  averageTicket: number;
};

const PAID_STATUSES = ["paid", "approved", "completed"];

const AdminDashboardTab = () => {
  const [stats, setStats] = useState<OrderStats>({
    totalRevenue: 0,
    totalOrders: 0,
    approvedOrders: 0,
    rejectedOrders: 0,
    pendingOrders: 0,
    averageTicket: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  const fetchStats = async () => {
    setLoading(true);
    const { data: orders } = await supabase
      .from("orders")
      .select("id, status, valor, nome_completo, created_at")
      .order("created_at", { ascending: false });

    if (orders) {
      const approved = orders.filter((o) => PAID_STATUSES.includes(o.status));
      const rejected = orders.filter((o) => o.status === "rejected");
      const pending = orders.filter(
        (o) => !PAID_STATUSES.includes(o.status) && o.status !== "rejected"
      );
      const totalRevenue = approved.reduce((sum, o) => sum + Number(o.valor), 0);

      setStats({
        totalRevenue,
        totalOrders: orders.length,
        approvedOrders: approved.length,
        rejectedOrders: rejected.length,
        pendingOrders: pending.length,
        averageTicket: approved.length > 0 ? totalRevenue / approved.length : 0,
      });

      setRecentOrders(orders.slice(0, 8));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStats();

    const channel = supabase
      .channel("dashboard-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        fetchStats();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  };

  const statusLabel = (status: string) => {
    if (PAID_STATUSES.includes(status)) return { text: "Aprovado", color: "text-green-600 bg-green-100 dark:bg-green-900/30" };
    if (status === "rejected") return { text: "Rejeitado", color: "text-red-600 bg-red-100 dark:bg-red-900/30" };
    return { text: "Pendente", color: "text-yellow-600 bg-yellow-100 dark:bg-yellow-900/30" };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Carregando dashboard...</p>
      </div>
    );
  }

  const cards = [
    {
      title: "Receita Total",
      value: formatCurrency(stats.totalRevenue),
      icon: DollarSign,
      color: "text-green-600",
      bg: "bg-green-100 dark:bg-green-900/30",
    },
    {
      title: "Pedidos Aprovados",
      value: stats.approvedOrders.toString(),
      icon: CheckCircle,
      color: "text-green-600",
      bg: "bg-green-100 dark:bg-green-900/30",
    },
    {
      title: "Pedidos Pendentes",
      value: stats.pendingOrders.toString(),
      icon: Clock,
      color: "text-yellow-600",
      bg: "bg-yellow-100 dark:bg-yellow-900/30",
    },
    {
      title: "Pedidos Rejeitados",
      value: stats.rejectedOrders.toString(),
      icon: XCircle,
      color: "text-red-600",
      bg: "bg-red-100 dark:bg-red-900/30",
    },
    {
      title: "Total de Pedidos",
      value: stats.totalOrders.toString(),
      icon: ShoppingCart,
      color: "text-blue-600",
      bg: "bg-blue-100 dark:bg-blue-900/30",
    },
    {
      title: "Ticket Médio",
      value: formatCurrency(stats.averageTicket),
      icon: TrendingUp,
      color: "text-purple-600",
      bg: "bg-purple-100 dark:bg-purple-900/30",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div
            key={card.title}
            className="rounded-xl border border-border bg-card p-5 flex items-center gap-4 shadow-sm"
          >
            <div className={`w-12 h-12 rounded-lg ${card.bg} flex items-center justify-center flex-shrink-0`}>
              <card.icon className={`w-6 h-6 ${card.color}`} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{card.title}</p>
              <p className="text-2xl font-bold text-foreground">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-foreground mb-4">Pedidos Recentes</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 px-3 text-muted-foreground font-medium">Nome</th>
                <th className="text-left py-2 px-3 text-muted-foreground font-medium">Valor</th>
                <th className="text-left py-2 px-3 text-muted-foreground font-medium">Status</th>
                <th className="text-left py-2 px-3 text-muted-foreground font-medium">Data</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => {
                const st = statusLabel(order.status);
                return (
                  <tr key={order.id} className="border-b border-border/50 last:border-0">
                    <td className="py-2.5 px-3 text-foreground font-medium truncate max-w-[200px]">
                      {order.nome_completo}
                    </td>
                    <td className="py-2.5 px-3 text-foreground">
                      {formatCurrency(Number(order.valor))}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${st.color}`}>
                        {st.text}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">{formatDate(order.created_at)}</td>
                  </tr>
                );
              })}
              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-muted-foreground">
                    Nenhum pedido encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardTab;
