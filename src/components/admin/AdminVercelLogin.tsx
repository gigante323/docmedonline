import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, LogIn } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AdminVercelLoginProps {
  onLogin: () => void;
}

const AdminVercelLogin = ({ onLogin }: AdminVercelLoginProps) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !signInData.user) {
      toast({
        title: "Erro ao entrar",
        description: "Email ou senha incorretos.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // Validação no backend: o usuário precisa ter o papel 'vercel_admin'
    const { data: hasRole, error: roleError } = await supabase.rpc("has_role", {
      _user_id: signInData.user.id,
      _role: "vercel_admin",
    });

    if (roleError || !hasRole) {
      await supabase.auth.signOut();
      toast({
        title: "Acesso negado",
        description: "Sua conta não tem permissão para acessar o painel Vercel.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    onLogin();
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 bg-accent rounded-full flex items-center justify-center">
            <Shield className="w-6 h-6 text-accent-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Painel Vercel</h1>
          <p className="text-muted-foreground text-sm">Acesso restrito — somente pedidos do Vercel</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@email.com"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            <LogIn className="w-4 h-4 mr-2" />
            {loading ? "Entrando..." : "Entrar"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default AdminVercelLogin;
