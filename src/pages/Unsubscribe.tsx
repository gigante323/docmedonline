import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type State = "validating" | "valid" | "already" | "invalid" | "submitting" | "done" | "error";

const Unsubscribe = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<State>("validating");

  useEffect(() => {
    if (!token) { setState("invalid"); return; }
    (async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`,
          { headers: { apikey: SUPABASE_ANON_KEY } }
        );
        const data = await res.json();
        if (data.valid) setState("valid");
        else if (data.reason === "already_unsubscribed") setState("already");
        else setState("invalid");
      } catch { setState("error"); }
    })();
  }, [token]);

  const confirm = async () => {
    setState("submitting");
    try {
      const { data, error } = await supabase.functions.invoke("handle-email-unsubscribe", { body: { token } });
      if (error) throw error;
      if (data?.success || data?.reason === "already_unsubscribed") setState("done");
      else setState("error");
    } catch { setState("error"); }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-md bg-card rounded-2xl shadow-md p-8 text-center border border-border">
        <h1 className="text-2xl font-bold text-primary mb-2">Justmed</h1>
        <p className="text-sm text-muted-foreground mb-6">Gerenciar e-mails</p>

        {state === "validating" && (
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p>Validando link...</p>
          </div>
        )}

        {state === "valid" && (
          <>
            <p className="text-foreground mb-6">
              Deseja realmente cancelar o recebimento de e-mails da Justmed?
            </p>
            <button onClick={confirm} className="w-full py-3 rounded-lg bg-destructive text-destructive-foreground font-semibold hover:opacity-90 transition">
              Confirmar cancelamento
            </button>
          </>
        )}

        {state === "submitting" && (
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p>Processando...</p>
          </div>
        )}

        {(state === "done" || state === "already") && (
          <div className="flex flex-col items-center gap-3">
            <CheckCircle2 className="w-12 h-12 text-green-600" />
            <p className="text-foreground font-medium">
              {state === "already" ? "Você já havia cancelado o recebimento." : "Cancelamento confirmado!"}
            </p>
            <p className="text-sm text-muted-foreground">Você não receberá mais e-mails desta lista.</p>
          </div>
        )}

        {(state === "invalid" || state === "error") && (
          <div className="flex flex-col items-center gap-3">
            <XCircle className="w-12 h-12 text-destructive" />
            <p className="text-foreground font-medium">Link inválido ou expirado.</p>
          </div>
        )}
      </div>
    </main>
  );
};

export default Unsubscribe;
