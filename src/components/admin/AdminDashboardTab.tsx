import { useEffect, useState, useMemo } from "react";
import { format, subDays, startOfDay, endOfDay, eachDayOfInterval, eachWeekOfInterval, startOfWeek, endOfWeek, eachMonthOfInterval, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, CheckCircle, XCircle, Clock, TrendingUp, ShoppingCart, CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

const PAID_STATUSES = ["paid", "approved", "completed"];

type PeriodKey = "7d" | "30d" | "90d" | "custom";
type ChartGranularity = "daily" | "weekly" | "monthly";

type Stats = {
  totalRevenue: number;
  totalOrders: number;
  approvedOrders: number;
  rejectedOrders: number;
  pendingOrders: number;
  averageTicket: number;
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

interface AdminDashboardTabProps {
  sourceFilter?: string;
}

const AdminDashboardTab = ({ sourceFilter }: AdminDashboardTabProps = {}) => {
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [customFrom, setCustomFrom] = useState<Date | undefined>(undefined);
  const [customTo, setCustomTo] = useState<Date | undefined>(undefined);
  const [chartGranularity, setChartGranularity] = useState<ChartGranularity>("daily");

  const fetchOrders = async () => {
    setLoading(true);
    let liveQuery = supabase.from("orders").select("id, status, valor, created_at, source").order("created_at", { ascending: false });
    if (sourceFilter) liveQuery = liveQuery.eq("source", sourceFilter);
    const [liveRes, archivedRes] = await Promise.all([
      liveQuery,
      // archived_orders has no source column; only include when not filtering
      sourceFilter
        ? Promise.resolve({ data: [] as any[] })
        : supabase.from("archived_orders").select("original_order_id, status, valor, created_at").order("created_at", { ascending: false }),
    ]);
    const liveOrders = (liveRes.data || []).map((o: any) => ({ ...o, _source: "live" }));
    const archivedOrders = ((archivedRes as any).data || []).map((o: any) => ({ id: o.original_order_id, status: o.status, valor: o.valor, created_at: o.created_at, _source: "archived" }));
    const liveIds = new Set(liveOrders.map((o: any) => o.id));
    const uniqueArchived = archivedOrders.filter((o: any) => !liveIds.has(o.id));
    setAllOrders([...liveOrders, ...uniqueArchived]);
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
    const channel = supabase
      .channel(`dashboard-orders-${sourceFilter || 'all'}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchOrders())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [sourceFilter]);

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
  const periodOrders = filterByRange(periodFrom, periodTo);
  const periodStats = computeStats(periodOrders);

  // Chart data
  const chartData = useMemo(() => {
    if (periodOrders.length === 0) return [];

    const approvedOrders = periodOrders.filter((o) => PAID_STATUSES.includes(o.status));

    if (chartGranularity === "daily") {
      const days = eachDayOfInterval({ start: periodFrom, end: periodTo });
      return days.map((day) => {
        const dayStart = startOfDay(day);
        const dayEnd = endOfDay(day);
        const dayOrders = approvedOrders.filter((o) => {
          const d = new Date(o.created_at);
          return d >= dayStart && d <= dayEnd;
        });
        return {
          label: format(day, "dd/MM", { locale: ptBR }),
          receita: dayOrders.reduce((s, o) => s + Number(o.valor), 0),
          pedidos: dayOrders.length,
        };
      });
    }

    if (chartGranularity === "weekly") {
      const weeks = eachWeekOfInterval({ start: periodFrom, end: periodTo }, { weekStartsOn: 1 });
      return weeks.map((weekStart) => {
        const wStart = startOfDay(weekStart);
        const wEnd = endOfDay(subDays(startOfDay(subDays(weekStart, -7)), 1));
        const weekOrders = approvedOrders.filter((o) => {
          const d = new Date(o.created_at);
          return d >= wStart && d <= wEnd;
        });
        return {
          label: `${format(wStart, "dd/MM")}`,
          receita: weekOrders.reduce((s, o) => s + Number(o.valor), 0),
          pedidos: weekOrders.length,
        };
      });
    }

    // monthly
    const months = eachMonthOfInterval({ start: periodFrom, end: periodTo });
    return months.map((month) => {
      const mStart = startOfMonth(month);
      const mEnd = endOfMonth(month);
      const monthOrders = approvedOrders.filter((o) => {
        const d = new Date(o.created_at);
        return d >= mStart && d <= mEnd;
      });
      return {
        label: format(month, "MMM/yy", { locale: ptBR }),
        receita: monthOrders.reduce((s, o) => s + Number(o.valor), 0),
        pedidos: monthOrders.length,
      };
    });
  }, [periodOrders, chartGranularity, periodFrom, periodTo]);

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

  const StatsCards = ({ stats }: { stats: Stats }) => {
    const cards = [
      { title: "Receita", value: formatCurrency(stats.totalRevenue), icon: DollarSign, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30" },
      { title: "Aprovados", value: stats.approvedOrders.toString(), icon: CheckCircle, color: "text-green-600", bg: "bg-green-100 dark:bg-green-900/30" },
      { title: "Pendentes", value: stats.pendingOrders.toString(), icon: Clock, color: "text-yellow-600", bg: "bg-yellow-100 dark:bg-yellow-900/30" },
      { title: "Rejeitados", value: stats.rejectedOrders.toString(), icon: XCircle, color: "text-red-600", bg: "bg-red-100 dark:bg-red-900/30" },
      { title: "Total", value: stats.totalOrders.toString(), icon: ShoppingCart, color: "text-blue-600", bg: "bg-blue-100 dark:bg-blue-900/30" },
      { title: "Ticket Médio", value: formatCurrency(stats.averageTicket), icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-100 dark:bg-purple-900/30" },
    ];

    return (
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
    );
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
        <p className="text-xs font-medium text-foreground mb-1">{label}</p>
        <p className="text-sm text-green-600 font-bold">{formatCurrency(payload[0]?.value || 0)}</p>
        {payload[1] && (
          <p className="text-xs text-muted-foreground">{payload[1].value} pedidos</p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Today & Yesterday */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <h3 className="text-base font-bold text-foreground">Hoje</h3>
            <span className="text-xs text-muted-foreground ml-auto">{format(now, "dd/MM/yyyy")}</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-green-600">{formatCurrency(todayStats.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground">Receita</p>
            </div>
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-foreground">{todayStats.approvedOrders}</p>
              <p className="text-xs text-muted-foreground">Aprovados</p>
            </div>
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-foreground">{todayStats.totalOrders}</p>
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
              <p className="text-xl sm:text-2xl font-bold text-green-600">{formatCurrency(yesterdayStats.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground">Receita</p>
            </div>
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-foreground">{yesterdayStats.approvedOrders}</p>
              <p className="text-xs text-muted-foreground">Aprovados</p>
            </div>
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-foreground">{yesterdayStats.totalOrders}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>
        </div>
      </div>

      {/* Period Selector + Stats + Chart */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-5">
        {/* Period buttons */}
        <div className="flex flex-wrap items-center gap-2">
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
            <div className="flex items-center gap-2 ml-2 flex-wrap">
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

        <p className="text-sm font-medium text-foreground">
          {period === "custom" && customFrom && customTo
            ? `${format(customFrom, "dd/MM/yyyy")} até ${format(customTo, "dd/MM/yyyy")}`
            : periodLabels[period]}
        </p>

        {/* Stats Cards */}
        <StatsCards stats={periodStats} />

        {/* Chart Granularity */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-2">
          <h3 className="text-sm font-semibold text-foreground">Gráfico de Receita</h3>
          <div className="flex gap-1">
            {(["daily", "weekly", "monthly"] as ChartGranularity[]).map((g) => (
              <Button
                key={g}
                variant={chartGranularity === g ? "default" : "ghost"}
                size="sm"
                className="text-xs h-7 px-3"
                onClick={() => setChartGranularity(g)}
              >
                {g === "daily" ? "Diário" : g === "weekly" ? "Semanal" : "Mensal"}
              </Button>
            ))}
          </div>
        </div>

        {/* Chart */}
        <div className="w-full h-[280px] sm:h-[320px]">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(142, 71%, 45%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(142, 71%, 45%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  className="fill-muted-foreground"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `R$${v}`}
                  width={60}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="receita"
                  stroke="hsl(142, 71%, 45%)"
                  strokeWidth={2}
                  fill="url(#revenueGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground text-sm">Nenhum dado para o período selecionado.</p>
            </div>
          )}
        </div>

        {/* Orders bar chart */}
        <div className="pt-2">
          <h3 className="text-sm font-semibold text-foreground mb-3">Pedidos Aprovados</h3>
          <div className="w-full h-[200px] sm:h-[240px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    className="fill-muted-foreground"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    className="fill-muted-foreground"
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    width={30}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="pedidos" fill="hsl(207, 68%, 33%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground text-sm">Nenhum dado para o período selecionado.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardTab;
