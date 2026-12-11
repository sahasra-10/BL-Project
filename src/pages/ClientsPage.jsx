import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, FileSignature } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApp } from "@/components/providers/app-context";
import { formatINR } from "@/lib/format";
import { ConfigureAgreementDialog } from "@/components/clients/configure-agreement-dialog";

export default function ClientsPage() {
  const { refreshTick } = useApp();
  const [clients, setClients] = useState([]);
  const [wonPending, setWonPending] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [configuringDeal, setConfiguringDeal] = useState(null);

  const load = useCallback(async () => {
    try {
      const [clientsRes, dashRes] = await Promise.all([
        fetch("/api/clients", { cache: "no-store" }),
        fetch("/api/dashboard", { cache: "no-store" }),
      ]);
      const cData = await clientsRes.json();
      const dData = await dashRes.json();
      setClients(cData.clients ?? []);
      setWonPending(cData.wonDealsWithoutAgreement ?? []);
      setEmployees(dData.employees ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Clients &amp; Agreements
          </h1>
          <p className="text-xs text-muted-foreground">
            Centralized customer workspaces linking agreements, delivery milestones, billing, and commitments.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/pipeline">View Won Deals</Link>
        </Button>
      </div>

      {wonPending.length > 0 && (
        <Card className="border-primary/30 bg-primary/[0.03]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-primary">
              <FileSignature className="h-4 w-4" aria-hidden="true" />
              Won Deals Ready for Agreement Setup ({wonPending.length})
            </CardTitle>
            <CardDescription>
              Configure delivery milestones and billing conditions to activate work.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {wonPending.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-2 rounded-md border bg-card p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-xs font-semibold">
                    {d.client?.name ?? d.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {d.title} · Value {formatINR(d.contractValue)}
                  </p>
                </div>
                <Button size="sm" onClick={() => setConfiguringDeal(d)}>
                  Configure Agreement
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Client Directory</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-40 animate-pulse rounded bg-muted" />
          ) : clients.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-dashed py-12 text-center">
              <Building2 className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2 text-xs font-medium text-foreground">
                No active clients yet
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Mark a feasible deal as Won in Leads &amp; Deals to create a client workspace.
              </p>
              <Button size="sm" asChild className="mt-3">
                <Link to="/pipeline">Go to Pipeline</Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="pb-2.5 font-medium">Client</th>
                    <th className="pb-2.5 font-medium">Primary Contact</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Contracted</th>
                    <th className="pb-2.5 font-medium">Outstanding</th>
                    <th className="pb-2.5 font-medium">At Risk</th>
                    <th className="pb-2.5 text-right font-medium">Workspace</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {clients.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/40">
                      <td className="py-3">
                        <Link
                          to={`/clients/${c.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="text-[11px] text-muted-foreground">
                          {c.industry} · {c.agreements.length} agreement(s)
                        </p>
                      </td>
                      <td className="py-3">
                        <p className="font-medium">{c.primaryContactName}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {c.primaryContactEmail}
                        </p>
                      </td>
                      <td className="py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3 font-medium tabular-nums">
                        {formatINR(c.totalContractValue)}
                      </td>
                      <td className="py-3 tabular-nums">
                        {formatINR(c.outstandingBalance)}
                      </td>
                      <td className="py-3 tabular-nums">
                        {c.revenueAtRisk > 0 ? (
                          <span className="font-semibold text-rose-700 dark:text-rose-300">
                            {formatINR(c.revenueAtRisk)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">₹0</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/clients/${c.id}`}>
                            Open Workspace
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {configuringDeal?.client && (
        <ConfigureAgreementDialog
          open={Boolean(configuringDeal)}
          onOpenChange={(v) => !v && setConfiguringDeal(null)}
          clientId={configuringDeal.client.id}
          clientName={configuringDeal.client.name}
          dealId={configuringDeal.id}
          defaultValue={configuringDeal.contractValue}
          defaultCost={configuringDeal.estimatedDeliveryCost}
          employees={employees}
          onCreated={load}
        />
      )}
    </div>
  );
}
