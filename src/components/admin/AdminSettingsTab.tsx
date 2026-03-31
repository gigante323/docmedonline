import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, Loader2, Key } from "lucide-react";

const AdminSettingsTab = () => {
  const [pixKey, setPixKey] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [merchantCity, setMerchantCity] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const fetchSettings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("app_settings" as any)
      .select("key, value")
      .in("key", ["pix_key", "merchant_name", "merchant_city"]);

    if (data) {
      (data as any[]).forEach((row: any) => {
        if (row.key === "pix_key") setPixKey(row.value);
        if (row.key === "merchant_name") setMerchantName(row.value);
        if (row.key === "merchant_city") setMerchantCity(row.value);
      });
    }
    setLoading(false);
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = [
        { key: "pix_key", value: pixKey },
        { key: "merchant_name", value: merchantName },
        { key: "merchant_city", value: merchantCity },
      ];

      for (const u of updates) {
        await (supabase.from("app_settings" as any).update({ value: u.value, updated_at: new Date().toISOString() }) as any).eq("key", u.key);
      }

      toast({ title: "Configurações salvas!", description: "A chave PIX foi atualizada com sucesso." });
    } catch {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <p className="text-muted-foreground text-sm mb-6">
        Configure a chave PIX e os dados do recebedor para a página de pagamento.
      </p>

      <div className="max-w-xl space-y-6">
        {/* PIX Key */}
        <div className="border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Key className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Chave PIX</h3>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1 block">
              Chave Aleatória / CPF / CNPJ / E-mail / Telefone
            </label>
            <input
              type="text"
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder="Ex: a1b2c3d4-e5f6-7890-abcd-ef1234567890"
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm font-mono"
            />
          </div>
        </div>

        {/* Merchant Info */}
        <div className="border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Dados do Recebedor</h3>
          </div>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Nome do Recebedor</label>
              <input
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Cidade</label>
              <input
                type="text"
                value={merchantCity}
                onChange={(e) => setMerchantCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={saving || !pixKey.trim()}
          className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Salvando...</>
          ) : (
            <><Save className="w-4 h-4" /> Salvar Configurações</>
          )}
        </button>
      </div>
    </div>
  );
};

export default AdminSettingsTab;
