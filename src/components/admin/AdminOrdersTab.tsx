import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle, XCircle, Eye, Download, Loader2, RefreshCw, Search, Trash2, MessageCircle, ImageIcon, Upload,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendente", color: "bg-yellow-100 text-yellow-800" },
  awaiting_payment: { label: "Aguardando Pagamento", color: "bg-yellow-100 text-yellow-800" },
  paid: { label: "Pago", color: "bg-emerald-100 text-emerald-800" },
  receipt_uploaded: { label: "Comprovante Enviado", color: "bg-blue-100 text-blue-800" },
  completed: { label: "Aprovado", color: "bg-green-100 text-green-800" },
  rejected: { label: "Rejeitado", color: "bg-red-100 text-red-800" },
};

interface AdminOrdersTabProps {
  sourceFilter?: string;
}

const AdminOrdersTab = ({ sourceFilter }: AdminOrdersTabProps = {}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [receiptDialog, setReceiptDialog] = useState(false);
  const [logoDialog, setLogoDialog] = useState(false);
  const [logoOrder, setLogoOrder] = useState<Order | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const logoFileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    let query = supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (sourceFilter) query = query.eq("source", sourceFilter);
    const { data, error } = await query;

    if (error) {
      toast({ title: "Erro ao carregar pedidos", variant: "destructive" });
    } else {
      setOrders(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();

    const channel = supabase
      .channel(`admin-orders-${sourceFilter || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchOrders();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [sourceFilter]);

  const handleApprove = async (order: Order) => {
    setApproving(order.id);
    try {
      const { data, error } = await supabase.functions.invoke("generate-certificate", {
        body: { orderId: order.id },
      });
      if (error) throw error;
      toast({ title: "Pedido aprovado!", description: "Atestado gerado com sucesso." });
      fetchOrders();
    } catch {
      toast({ title: "Erro ao aprovar", variant: "destructive" });
    } finally {
      setApproving(null);
    }
  };

  const handleReject = async (orderId: string) => {
    await (supabase.from("orders").update({ status: "rejected" }) as any).eq("id", orderId);
    toast({ title: "Pedido rejeitado" });
    fetchOrders();
  };

  const archiveOrders = async (ordersToArchive: Order[]) => {
    if (ordersToArchive.length === 0) return;
    const records = ordersToArchive.map((o) => ({
      original_order_id: o.id,
      status: o.status,
      valor: o.valor,
      created_at: o.created_at,
    }));
    await supabase.from("archived_orders").insert(records as any);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const orderToDelete = orders.find((o) => o.id === deleteTarget);
    if (orderToDelete) await archiveOrders([orderToDelete]);
    const { error } = await supabase.from("orders").delete().eq("id", deleteTarget);
    if (error) {
      toast({ title: "Erro ao apagar pedido", variant: "destructive" });
    } else {
      toast({ title: "Pedido apagado com sucesso" });
      fetchOrders();
    }
    setDeleteTarget(null);
  };

  const handleDeleteAll = async () => {
    setDeletingAll(true);
    const toDelete = filtered;
    await archiveOrders(toDelete);
    const ids = toDelete.map((o) => o.id);
    const { error } = await supabase.from("orders").delete().in("id", ids);
    if (error) {
      toast({ title: "Erro ao apagar pedidos", variant: "destructive" });
    } else {
      toast({ title: `${ids.length} pedido(s) apagado(s)` });
      fetchOrders();
    }
    setDeletingAll(false);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !logoOrder) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Selecione uma imagem (PNG, JPG)", variant: "destructive" });
      return;
    }

    setUploadingLogo(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const fileName = `logo_order_${logoOrder.id}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("certificates")
        .upload(fileName, file, { upsert: true, contentType: file.type });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("certificates")
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl;

      const { error: updateError } = await supabase
        .from("orders")
        .update({ custom_logo_url: publicUrl } as any)
        .eq("id", logoOrder.id);

      if (updateError) throw updateError;

      toast({ title: "Logo personalizada salva!", description: "Ao aprovar este pedido, o atestado usará esta logo." });
      setLogoDialog(false);
      fetchOrders();
    } catch (err) {
      console.error("Logo upload error:", err);
      toast({ title: "Erro ao enviar logo", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (logoFileRef.current) logoFileRef.current.value = "";
    }
  };

  const handleRemoveLogo = async () => {
    if (!logoOrder) return;
    setUploadingLogo(true);
    try {
      await supabase
        .from("orders")
        .update({ custom_logo_url: null } as any)
        .eq("id", logoOrder.id);

      toast({ title: "Logo removida", description: "Será usada a logo padrão." });
      setLogoDialog(false);
      fetchOrders();
    } catch {
      toast({ title: "Erro ao remover logo", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const getFilteredByTab = (list: Order[]) => {
    switch (activeTab) {
      case "pending":
        return list.filter((o) => ["pending", "awaiting_payment", "receipt_uploaded"].includes(o.status));
      case "paid":
        return list.filter((o) => o.status === "paid");
      case "completed":
        return list.filter((o) => o.status === "completed");
      case "rejected":
        return list.filter((o) => o.status === "rejected");
      default:
        return list;
    }
  };

  const filtered = getFilteredByTab(
    orders.filter((o) => {
      const q = search.toLowerCase();
      return (
        o.nome_completo.toLowerCase().includes(q) ||
        o.cpf.includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.id.includes(q)
      );
    })
  );

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString("pt-BR", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
      });
    } catch { return d; }
  };

  const pendingCount = orders.filter((o) => ["pending", "awaiting_payment", "receipt_uploaded"].includes(o.status)).length;
  const paidCount = orders.filter((o) => o.status === "paid").length;
  const completedCount = orders.filter((o) => o.status === "completed").length;
  const rejectedCount = orders.filter((o) => o.status === "rejected").length;

  return (
    <div>
      {/* Search + Refresh */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar por nome, CPF, email ou ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-input bg-background text-foreground text-sm"
          />
        </div>
        <button
          onClick={fetchOrders}
          className="p-2 rounded-lg border border-input hover:bg-muted transition-colors"
        >
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              className="px-3 py-2 rounded-lg border border-destructive text-destructive hover:bg-destructive/10 transition-colors text-sm flex items-center gap-1"
              disabled={filtered.length === 0}
            >
              <Trash2 className="w-4 h-4" />
              Apagar Todos
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apagar todos os pedidos visíveis?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta ação irá apagar {filtered.length} pedido(s) da aba atual. Essa ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAll}
                disabled={deletingAll}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deletingAll ? "Apagando..." : "Apagar Todos"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        {[
          { label: "Total", count: orders.length, cls: "bg-muted" },
          { label: "Pendentes", count: pendingCount, cls: "bg-yellow-50 text-yellow-800" },
          { label: "Pagos", count: paidCount, cls: "bg-emerald-50 text-emerald-800" },
          { label: "Aprovados", count: completedCount, cls: "bg-green-50 text-green-800" },
          { label: "Rejeitados", count: rejectedCount, cls: "bg-red-50 text-red-800" },
        ].map((s) => (
          <div key={s.label} className={`rounded-xl p-4 text-center ${s.cls}`}>
            <p className="text-2xl font-bold">{s.count}</p>
            <p className="text-sm">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">Todos ({orders.length})</TabsTrigger>
          <TabsTrigger value="pending">Pendentes ({pendingCount})</TabsTrigger>
          <TabsTrigger value="paid">Pagos ({paidCount})</TabsTrigger>
          <TabsTrigger value="completed">Aprovados ({completedCount})</TabsTrigger>
          <TabsTrigger value="rejected">Rejeitados ({rejectedCount})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>CPF</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Comprovante</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Nenhum pedido encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((order) => {
                  const st = statusLabels[order.status] || statusLabels.pending;
                  const hasCustomLogo = !!(order as any).custom_logo_url;
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="text-xs whitespace-nowrap">{formatDate(order.created_at)}</TableCell>
                      <TableCell className="font-medium text-sm">{order.nome_completo}</TableCell>
                      <TableCell className="text-xs font-mono">{order.cpf}</TableCell>
                      <TableCell className="text-xs">{order.tipo_atestado}</TableCell>
                      <TableCell className="text-sm font-semibold">R$ {Number(order.valor).toFixed(2).replace(".", ",")}</TableCell>
                      <TableCell>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${st.color}`}>
                          {st.label}
                        </span>
                      </TableCell>
                      <TableCell>
                        {order.receipt_url ? (
                          <button
                            onClick={() => { setSelectedOrder(order); setReceiptDialog(true); }}
                            className="text-primary hover:underline text-xs flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> Ver
                          </button>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {/* Logo personalizada */}
                          <button
                            onClick={() => { setLogoOrder(order); setLogoDialog(true); }}
                            className={`p-1.5 rounded-md transition-colors ${hasCustomLogo ? 'bg-purple-100 text-purple-700 hover:bg-purple-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                            title={hasCustomLogo ? "Logo personalizada (clique para trocar)" : "Definir logo personalizada"}
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>

                          {["pending", "awaiting_payment"].includes(order.status) && (
                            <a
                              href={`https://api.whatsapp.com/send/?phone=55${order.telefone.replace(/\D/g, "")}&text=${encodeURIComponent(
                                `Olá ${order.nome_completo.split(" ")[0]}! Identificamos seu pedido #${order.id.slice(0, 8)} no valor de R$ ${Number(order.valor).toFixed(2).replace(".", ",")}. Você já efetuou o pagamento via Pix? Se sim, por favor nos envie o comprovante por aqui. Obrigado!`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-md bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                              title="Cobrar via WhatsApp"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          {order.status !== "completed" && (
                            <button
                              onClick={() => handleApprove(order)}
                              disabled={approving === order.id}
                              className="p-1.5 rounded-md bg-green-100 text-green-700 hover:bg-green-200 transition-colors disabled:opacity-50"
                              title="Aprovar e gerar atestado"
                            >
                              {approving === order.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {order.status !== "rejected" && order.status !== "completed" && (
                            <button
                              onClick={() => handleReject(order.id)}
                              className="p-1.5 rounded-md bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                              title="Rejeitar"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          {order.pdf_url && (
                            <a
                              href={order.pdf_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
                              title="Baixar PDF"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            onClick={() => setDeleteTarget(order.id)}
                            className="p-1.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                            title="Apagar pedido"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Receipt Dialog */}
      <Dialog open={receiptDialog} onOpenChange={setReceiptDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Comprovante de Pagamento</DialogTitle>
            <DialogDescription>
              {selectedOrder?.nome_completo} — {selectedOrder?.cpf}
            </DialogDescription>
          </DialogHeader>
          {selectedOrder?.receipt_url && (
            <div className="flex justify-center">
              {selectedOrder.receipt_url.endsWith(".pdf") ? (
                <a href={selectedOrder.receipt_url} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  Abrir PDF do comprovante
                </a>
              ) : (
                <img src={selectedOrder.receipt_url} alt="Comprovante" className="max-h-[60vh] rounded-lg border border-border" />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Logo Dialog */}
      <Dialog open={logoDialog} onOpenChange={setLogoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Logo do Atestado</DialogTitle>
            <DialogDescription>
              {logoOrder?.nome_completo} — Defina uma logo personalizada para este pedido.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {(logoOrder as any)?.custom_logo_url && (
              <div className="p-4 bg-muted rounded-lg flex items-center justify-center">
                <img
                  src={(logoOrder as any).custom_logo_url}
                  alt="Logo personalizada"
                  className="max-h-16 object-contain"
                />
              </div>
            )}

            <input
              ref={logoFileRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              onChange={handleLogoUpload}
              className="hidden"
            />

            <button
              onClick={() => logoFileRef.current?.click()}
              disabled={uploadingLogo}
              className="w-full py-2.5 rounded-lg border border-input bg-background text-foreground text-sm font-medium hover:bg-muted transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {uploadingLogo ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Enviando...</>
              ) : (
                <><Upload className="w-4 h-4" /> {(logoOrder as any)?.custom_logo_url ? "Trocar Logo" : "Enviar Logo"}</>
              )}
            </button>

            {(logoOrder as any)?.custom_logo_url && (
              <button
                onClick={handleRemoveLogo}
                disabled={uploadingLogo}
                className="w-full py-2 rounded-lg border border-destructive text-destructive text-sm font-medium hover:bg-destructive/10 transition-colors disabled:opacity-50"
              >
                Remover Logo (usar padrão)
              </button>
            )}

            <p className="text-xs text-muted-foreground text-center">
              Se nenhuma logo for definida, será usada a logo padrão global.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O pedido será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminOrdersTab;
