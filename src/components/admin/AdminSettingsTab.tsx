import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, Loader2, Key, ImageIcon, Upload, FileText } from "lucide-react";

const AdminSettingsTab = () => {
  const [pixKey, setPixKey] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [merchantCity, setMerchantCity] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoPreview, setLogoPreview] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const fetchSettings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["pix_key", "merchant_name", "merchant_city", "certificate_logo_url", "certificate_body_template"]);

    if (data) {
      (data as any[]).forEach((row: any) => {
        if (row.key === "pix_key") setPixKey(row.value);
        if (row.key === "merchant_name") setMerchantName(row.value);
        if (row.key === "merchant_city") setMerchantCity(row.value);
        if (row.key === "certificate_body_template") setBodyTemplate(row.value);
        if (row.key === "certificate_logo_url") {
          setLogoUrl(row.value);
          setLogoPreview(row.value);
        }
      });
    }
    setLoading(false);
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Selecione uma imagem (PNG, JPG)", variant: "destructive" });
      return;
    }

    setUploadingLogo(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const fileName = `logo_header_custom.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("certificates")
        .upload(fileName, file, { upsert: true, contentType: file.type });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("certificates")
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl + "?t=" + Date.now();
      setLogoUrl(publicUrl);
      setLogoPreview(publicUrl);

      // Save to app_settings
      const { error: upsertError } = await supabase
        .from("app_settings")
        .upsert({ key: "certificate_logo_url", value: publicUrl, updated_at: new Date().toISOString() }, { onConflict: "key" });

      if (upsertError) throw upsertError;

      toast({ title: "Logo atualizada!", description: "A nova logo será usada nos próximos atestados gerados." });
    } catch (err) {
      console.error("Logo upload error:", err);
      toast({ title: "Erro ao enviar logo", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = [
        { key: "pix_key", value: pixKey },
        { key: "merchant_name", value: merchantName },
        { key: "merchant_city", value: merchantCity },
        { key: "certificate_body_template", value: bodyTemplate },
      ];

      for (const u of updates) {
        await supabase
          .from("app_settings")
          .upsert({ key: u.key, value: u.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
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
        Configure a chave PIX, dados do recebedor e a logo do atestado.
      </p>

      <div className="max-w-xl space-y-6">
        {/* Certificate Logo */}
        <div className="border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ImageIcon className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Logo do Atestado (PDF)</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Envie uma imagem PNG ou JPG para substituir a logo no cabeçalho do atestado.
          </p>

          {logoPreview && (
            <div className="mb-4 p-4 bg-muted rounded-lg flex items-center justify-center">
              <img
                src={logoPreview}
                alt="Logo atual do atestado"
                className="max-h-16 object-contain"
                onError={() => setLogoPreview("")}
              />
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            onChange={handleLogoUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingLogo}
            className="w-full py-2.5 rounded-lg border border-input bg-background text-foreground text-sm font-medium hover:bg-muted transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploadingLogo ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Enviando...</>
            ) : (
              <><Upload className="w-4 h-4" /> {logoPreview ? "Trocar Logo" : "Enviar Logo"}</>
            )}
          </button>
        </div>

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

        {/* Certificate Body Template */}
        <div className="border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Texto do Atestado (Corpo)</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            Use os marcadores <code className="px-1 bg-muted rounded">{"{data}"}</code> para a data de início e{" "}
            <code className="px-1 bg-muted rounded">{"{dias}"}</code> para os dias de afastamento. Eles serão substituídos automaticamente em cada atestado.
          </p>
          <textarea
            value={bodyTemplate}
            onChange={(e) => setBodyTemplate(e.target.value)}
            rows={4}
            placeholder="Esteve sob cuidados profissionais no dia {data} e Devera permanecer em repouso a partir de hoje ({data}) por {dias} dia(s)."
            className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm font-mono resize-y"
          />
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
