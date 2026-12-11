import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/components/providers/app-context";
import { AppShell } from "@/components/shell/app-shell";
import DashboardPage from "@/pages/DashboardPage";
import PipelinePage from "@/pages/PipelinePage";
import ClientsPage from "@/pages/ClientsPage";
import ClientWorkspacePage from "@/pages/ClientWorkspacePage";
import DeliveryPage from "@/pages/DeliveryPage";
import FinancePage from "@/pages/FinancePage";
import SupportPage from "@/pages/SupportPage";
import CustomerPortalPage from "@/pages/CustomerPortalPage";

export default function App() {
  return (
    <AppProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/clients/:id" element={<ClientWorkspacePage />} />
          <Route path="/delivery" element={<DeliveryPage />} />
          <Route path="/finance" element={<FinancePage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/portal" element={<CustomerPortalPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </AppProvider>
  );
}
