import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardList, FileText, Shield } from "lucide-react";
import AdminOrdersTab from "@/components/admin/AdminOrdersTab";
import AdminDocumentsTab from "@/components/admin/AdminDocumentsTab";

const Admin = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="bg-primary py-4 px-6 flex items-center gap-3">
        <Shield className="w-6 h-6 text-primary-foreground" />
        <h1 className="text-primary-foreground font-bold text-lg tracking-wide">
          Painel Administrativo
        </h1>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4" />
              Pedidos
            </TabsTrigger>
            <TabsTrigger value="documents" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Documentos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <AdminOrdersTab />
          </TabsContent>

          <TabsContent value="documents">
            <AdminDocumentsTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Admin;
