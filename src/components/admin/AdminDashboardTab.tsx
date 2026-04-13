import { useEffect, useState } from "react";
import { format, subDays, startOfDay, endOfDay, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, CheckCircle, XCircle, Clock, TrendingUp, ShoppingCart, CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const PAID_STATUSES = ["paid", "approved", "completed"];

type PeriodKey = "7d" | "30d" | "90d" | "custom";

type Stats = {
  totalRevenue: number;
  totalOrders: number;
  approvedOrders: number;
  rejectedOrders: number;
  pendingOrders: number;
  averageTicket: number;
};

const emptyStats: Stats = {
  totalRevenue: 0,
  totalOrders: 0,
  approvedOrders: 0,
  rejectedOrders: 0,
  pendingOrders: 0,
  averageTicket: 0,
};

function computeStats(orders: any[]): Stats {
  const approved = orders.filter((o) => PAID_STATUSES.includes(o.status));
  const rejected = orders.filter((o) => o.status === "rejected");
  const pending = orders.filter((o) => !PAID_STATUSES.includes(o.status) && o.status !== "rejected");
  const totalRevenue = approved.reduce((sum, o) => sum + Number(o.valor), 0);
  return {
    totalRevenue,
    totalOrders: orders.length,
    approvedOrders: approved.length,
    rejectedOrders: rejected.length,
    pendingOrders: pending.length,
    averageTicket: approved.length > 0 ? totalRevenue / approved.length : 0,
  };
}

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const AdminDashboardTab = () => {
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [customFrom, setCustomFrom] = useState<Date | undefined>(undefined);
  const [customTo, setCustomTo] = useState<Date | undefined>(undefined);

  const fetchOrders = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("orders")
      .select("id, status, valor, created_at")
      .order("created_at", { ascending: false });
    setAllOrders(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
    const channel = supabase
      .channel("dashboard-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchOrders())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Filter orders by date range
  const filterByRange = (from: Date, to: Date) =>
    allOrders.filter((o) => {
      const d = new Date(o.created_at);
      return d >= from && d <= to;
    });

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const yesterdayStart = startOfDay(subDays(now, 1));
  const yesterdayEnd = endOfDay(subDays(now, 1));

  const todayStats = computeStats(filterByRange(todayStart, todayEnd));
  const yesterdayStats = computeStats(filterByRange(yesterdayStart, yesterdayEnd));

  // Period stats
  let periodFrom: Date;
  let periodTo: Date = todayEnd;
  if (period === "7d") {
    periodFrom = startOfDay(subDays(now, 6));
  } else if (period === "30d") {
    periodFrom = startOfDay(subDays(now, 29));
  } else if (period === "90d") {
    periodFrom = startOfDay(subDays(now, 89));
  } else {
    periodFrom = customFrom ? startOfDay(customFrom) : startOfDay(subDays(now, 6));
    periodTo = customTo ? endOfDay(customTo) : todayEnd;
  }
  const periodStats = computeStats(filterByRange(periodFrom, periodTo));

  const periodLabels: Record<PeriodKey, string> = {
    "7d": "Últimos 7 dias",
    "30d": "Últimos 30 dias",
    "90d": "Últimos 90 dias",
    custom: "Personalizado",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Carregando dashboard...</p>
      </div>
    );
  }

  const StatsCards = ({ stats, label }: { stats: Stats; label: string }) => {
    const cards = [
      { title: "Receita", value: formatCurrency(stats.totalRevenue), icon: DollarSign, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30" },
      { title: "Aprovados", value: stats.approvedOrders.toString(), icon: CheckCircle, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30" },
      { title: "Pendentes", value: stats.pendingOrders.toString(), icon: Clock, color: "text-yellow-600", bg: "bg-yellow-100 dark:bg-yellow-900/30" },
      { title: "Rejeitados", value: stats.rejectedOrders.toString(), icon: XCircle, color: "text-red-600", bg: "bg-red-100 dark:bg-red-900/30" },
      { title: "Total", value: stats.totalOrders.toString(), icon: ShoppingCart, color: "text-blue-600", bg: "bg-blue-100 dark:bg-blue-900/30" },
      { title: "Ticket Médio", value: formatCurrency(stats.averageTicket), icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-100 dark:bg-purple-900/30" },
    ];

    return (
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">{label}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {cards.map((card) => (
            <div key={card.title} className="rounded-xl border border-border bg-card p-4 flex flex-col items-center text-center shadow-sm">
              <div className={`w-10 h-10 rounded-lg ${card.bg} flex items-center justify-center mb-2`}>
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <p className="text-xs text-muted-foreground">{card.title}</p>
              <p className="text-lg font-bold text-foreground">{card.value}</p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Today & Yesterday */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <h3 className="text-base font-bold text-foreground">Hoje</h3>
            <span className="text-xs text-muted-foreground ml-auto">{format(now, "dd/MM/yyyy")}</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{formatCurrency(todayStats.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground">Receita</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{todayStats.approvedOrders}</p>
              <p className="text-xs text-muted-foreground">Aprovados</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{todayStats.totalOrders}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-muted-foreground" />
            <h3 className="text-base font-bold text-foreground">Ontem</h3>
            <span className="text-xs text-muted-foreground ml-auto">{format(subDays(now, 1), "dd/MM/yyyy")}</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{formatCurrency(yesterdayStats.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground">Receita</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{yesterdayStats.approvedOrders}</p>
              <p className="text-xs text-muted-foreground">Aprovados</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{yesterdayStats.totalOrders}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>
        </div>
      </div>

      {/* Period Selector */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {(["7d", "30d", "90d", "custom"] as PeriodKey[]).map((key) => (
            <Button
              key={key}
              variant={period === key ? "default" : "outline"}
              size="sm"
              onClick={() => setPeriod(key)}
            >
              {periodLabels[key]}
            </Button>
          ))}

          {period === "custom" && (
            <div className="flex items-center gap-2 ml-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className={cn("w-[130px] justify-start text-left font-normal", !customFrom && "text-muted-foreground")}>
                    <CalendarIcon className="mr-1 h-3.5 w-3.5" />
                    {customFrom ? format(customFrom, "dd/MM/yyyy") : "De"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
              <span className="text-muted-foreground text-xs">até</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className={cn("w-[130px] justify-start text-left font-normal", !customTo && "text-muted-foreground")}>
                    <CalendarIcon className="mr-1 h-3.5 w-3.5" />
                    {customTo ? format(customTo, "dd/MM/yyyy") : "Até"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customTo} onSelect={setCustomTo} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>

        <p className="text-sm font-medium text-foreground mb-4">
          {period === "custom" && customFrom && customTo
            ? `${format(customFrom, "dd/MM/yyyy")} até ${format(customTo, "dd/MM/yyyy")}`
            : periodLabels[period]}
        </p>

        <StatsCards stats={periodStats} label="" />
      </div>
    </div>
  );
};

export default AdminDashboardTab;
