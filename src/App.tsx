import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Formulario from "./pages/Formulario.tsx";
import Pagamento from "./pages/Pagamento.tsx";
import Obrigado from "./pages/Obrigado.tsx";
import PoliticaPrivacidade from "./pages/PoliticaPrivacidade.tsx";
import TermosUso from "./pages/TermosUso.tsx";
import SobreNos from "./pages/SobreNos.tsx";
import NotFound from "./pages/NotFound.tsx";
import Admin from "./pages/Admin.tsx";
import AdminVercel from "./pages/AdminVercel.tsx";
import ValidarAtestado from "./pages/ValidarAtestado.tsx";
import ValidarVercel from "./pages/ValidarVercel.tsx";
import Unsubscribe from "./pages/Unsubscribe.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/formulario" element={<Formulario />} />
          <Route path="/pagamento" element={<Pagamento />} />
          <Route path="/obrigado" element={<Obrigado />} />
          <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
          <Route path="/termos-de-uso" element={<TermosUso />} />
          <Route path="/sobre-nos" element={<SobreNos />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin-vercel" element={<AdminVercel />} />
          <Route path="/validar/:id?" element={<ValidarAtestado />} />
          <Route path="/validar-vercel/:id" element={<ValidarVercel />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
