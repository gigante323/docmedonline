import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Download, Edit, Loader2, RefreshCw, FileText, Plus, ClipboardList } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Order = Tables<"orders">;

interface AdminDocumentsTabProps {
  sourceFilter?: string;
}

const AdminDocumentsTab = ({ sourceFilter }: AdminDocumentsTabProps = {}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [editDialog, setEditDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [downloadingRecord, setDownloadingRecord] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Order>>({});
  const { toast } = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    let query = supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (sourceFilter) query = query.eq("source", sourceFilter);
    const { data, error } = await query;

    if (!error) setOrders(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();

    const channel = supabase
      .channel(`admin-documents-${sourceFilter || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchOrders();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [sourceFilter]);

  const openEdit = (order: Order) => {
    setEditOrder(order);
    setFormData({
      created_at: order.created_at ? new Date(order.created_at).toISOString().slice(0, 16) : "",
      nome_completo: order.nome_completo,
      cpf: order.cpf,
      data_nascimento: order.data_nascimento,
      tipo_atestado: order.tipo_atestado,
      doenca: order.doenca,
      data_inicio: order.data_inicio,
      dias_afastamento: order.dias_afastamento,
      horario_chegada: order.horario_chegada,
      unidade_nome: order.unidade_nome,
      email: order.email,
      telefone: order.telefone,
      cep: order.cep,
      estado: order.estado,
      cidade: order.cidade,
      bairro: order.bairro,
      rua: order.rua,
      numero: order.numero,
      complemento: order.complemento,
      certificate_body: (order as any).certificate_body ?? "",
      doctor_nome_override: (order as any).doctor_nome_override ?? "",
      doctor_crm_override: (order as any).doctor_crm_override ?? "",
    } as any);
    setEditDialog(true);
  };

  const handleSave = async () => {
    if (!editOrder) return;
    setSaving(true);
    try {
      const updatePayload: Record<string, unknown> = { ...formData, updated_at: new Date().toISOString() };
      
      // Convert datetime-local back to ISO for created_at
      if (updatePayload.created_at && typeof updatePayload.created_at === 'string') {
        const parsed = new Date(updatePayload.created_at as string);
        if (!isNaN(parsed.getTime())) {
          updatePayload.created_at = parsed.toISOString();
        }
      }

      const { error: updateError } = await supabase
        .from("orders")
        .update(updatePayload as any)
        .eq("id", editOrder.id);

      if (updateError) throw updateError;

      toast({ title: "Dados atualizados! Regenerando PDF..." });
      setEditDialog(false);
      
      // Auto-regenerate PDF after saving (preserve current status)
      setRegenerating(editOrder.id);
      const { error } = await supabase.functions.invoke("generate-certificate", {
        body: { orderId: editOrder.id, keepStatus: true },
      });
      if (error) throw error;
      toast({ title: "PDF regenerado com sucesso!" });
      fetchOrders();
    } catch {
      toast({ title: "Erro ao salvar ou regenerar PDF", variant: "destructive" });
    } finally {
      setSaving(false);
      setRegenerating(null);
    }
  };

  const handleRegenerate = async (orderId: string) => {
    setRegenerating(orderId);
    try {
      const { error } = await supabase.functions.invoke("generate-certificate", {
        body: { orderId, keepStatus: true },
      });
      if (error) throw error;
      toast({ title: "PDF regenerado com sucesso!" });
      fetchOrders();
    } catch {
      toast({ title: "Erro ao regenerar PDF", variant: "destructive" });
    } finally {
      setRegenerating(null);
    }
  };

  const handleDownloadRecord = async (orderId: string) => {
    setDownloadingRecord(orderId);
    try {
      const { data, error } = await supabase.functions.invoke("generate-medical-record", {
        body: { orderId },
      });
      if (error) throw error;
      const { pdfBase64, fileName } = data as { pdfBase64: string; fileName: string };
      const binary = atob(pdfBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || `prontuario_${orderId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Prontuário baixado!" });
    } catch {
      toast({ title: "Erro ao gerar prontuário", variant: "destructive" });
    } finally {
      setDownloadingRecord(null);
    }
  };

  const updateField = (field: string, value: string | number | null) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const filteredOrders = orders.filter((o) =>
    searchTerm === "" || o.nome_completo?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-muted-foreground text-sm">
          Documentos gerados — edite os dados e regenere o PDF quando necessário.
        </p>
        <button
          onClick={fetchOrders}
          className="p-2 rounded-lg border border-input hover:bg-muted transition-colors"
        >
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Pesquisar por nome do cliente..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 rounded-lg border border-input bg-background text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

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
                <TableHead>Doença</TableHead>
                <TableHead>Dias</TableHead>
                <TableHead>PDF</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    {searchTerm ? "Nenhum cliente encontrado." : "Nenhum documento encontrado."}
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {new Date(order.created_at).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell className="font-medium text-sm">{order.nome_completo}</TableCell>
                    <TableCell className="text-xs font-mono">{order.cpf}</TableCell>
                    <TableCell className="text-xs">{order.tipo_atestado}</TableCell>
                    <TableCell className="text-xs">{order.doenca || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-center">{order.dias_afastamento}</TableCell>
                    <TableCell>
                      {order.pdf_url ? (
                        <a
                          href={order.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline text-xs flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Baixar
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEdit(order)}
                          className="p-1.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
                          title="Editar dados"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleRegenerate(order.id)}
                          disabled={regenerating === order.id}
                          className="p-1.5 rounded-md bg-green-100 text-green-700 hover:bg-green-200 transition-colors disabled:opacity-50"
                          title="Regenerar PDF"
                        >
                          {regenerating === order.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDownloadRecord(order.id)}
                          disabled={downloadingRecord === order.id}
                          className="p-1.5 rounded-md bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors disabled:opacity-50"
                          title="Baixar prontuário médico"
                        >
                          {downloadingRecord === order.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ClipboardList className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Documento</DialogTitle>
            <DialogDescription>
              Altere os dados e clique em Salvar. Depois, regenere o PDF.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          {[
              { label: "Data de Emissão", field: "created_at", type: "datetime-local" },
              { label: "Nome Completo", field: "nome_completo", type: "text" },
              { label: "CPF", field: "cpf", type: "text" },
              { label: "Data Nascimento", field: "data_nascimento", type: "date" },
              { label: "Email", field: "email", type: "email" },
              { label: "Telefone", field: "telefone", type: "text" },
              { label: "Tipo Atestado", field: "tipo_atestado", type: "text" },
              { label: "Doença / CID (deixe vazio para omitir)", field: "doenca", type: "text" },
              { label: "Data Início", field: "data_inicio", type: "date" },
              { label: "Dias Afastamento", field: "dias_afastamento", type: "number" },
              { label: "Horário Chegada", field: "horario_chegada", type: "text" },
              { label: "Unidade Médica", field: "unidade_nome", type: "text" },
              { label: "CEP", field: "cep", type: "text" },
              { label: "Estado", field: "estado", type: "text" },
              { label: "Cidade", field: "cidade", type: "text" },
              { label: "Bairro", field: "bairro", type: "text" },
              { label: "Rua", field: "rua", type: "text" },
              { label: "Número", field: "numero", type: "text" },
              { label: "Complemento", field: "complemento", type: "text" },
              { label: "Médico — Nome (sobrescreve)", field: "doctor_nome_override", type: "text" },
              { label: "Médico — CRM (sobrescreve)", field: "doctor_crm_override", type: "text" },
            ].map(({ label, field, type }) => (
              <div key={field}>
                <label className="text-sm font-medium text-foreground mb-1 block">{label}</label>
                <input
                  type={type}
                  value={(formData as any)[field] ?? ""}
                  onChange={(e) =>
                    updateField(field, type === "number" ? Number(e.target.value) : e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm"
                />
              </div>
            ))}
          </div>

          {/* Texto do corpo do atestado (por documento) */}
          <div className="mt-4">
            <label className="text-sm font-medium text-foreground mb-1 block">
              Texto do Atestado (Corpo)
            </label>
            <p className="text-xs text-muted-foreground mb-2">
              Use <code className="px-1 bg-muted rounded">{"{data}"}</code> para a data de início e{" "}
              <code className="px-1 bg-muted rounded">{"{dias}"}</code> para os dias. Se vazio, usa o texto padrão.
            </p>
            <textarea
              value={(formData as any).certificate_body ?? ""}
              onChange={(e) => updateField("certificate_body", e.target.value)}
              rows={4}
              placeholder="Esteve sob cuidados profissionais no dia {data} e deverá permanecer em repouso a partir de hoje ({data}) por {dias} dia(s)."
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono resize-y"
            />
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setEditDialog(false)}
              className="px-4 py-2 rounded-lg border border-input text-sm hover:bg-muted transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Salvar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminDocumentsTab;
