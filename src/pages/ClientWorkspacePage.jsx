import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSignature,
  ReceiptIndianRupee,
  Send,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/components/providers/app-context";
import { formatDate, formatINR, formatRelativeTime } from "@/lib/format";
import { ConfigureAgreementDialog } from "@/components/clients/configure-agreement-dialog";

export default function ClientWorkspacePage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { role, actorName, notify, refreshTick, triggerRefresh, setRole } =
    useApp();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [agreementModalOpen, setAgreementModalOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/clients/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load client workspace");
      const json = await res.json();
      setData(json);
    } catch {
      notify({ type: "error", title: "Could not load client workspace" });
    } finally {
      setLoading(false);
    }
  }, [id, notify]);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  useEffect(() => {
    if (searchParams.get("configure") === "1" && data?.client) {
      const pendingDeal = data.client.deals?.find(
        (d) => d.stage === "WON" && !d.agreement
      );
      if (pendingDeal) {
        setAgreementModalOpen(true);
      }
    }
  }, [searchParams, data]);

  const toggleTaskDone = async (taskId, currentStatus) => {
    const nextStatus = currentStatus === "DONE" ? "IN_PROGRESS" : "DONE";
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Task marked ${nextStatus}` });
      await load();
      triggerRefresh();
    }
  };

  const generateInvoice = async (billingConditionId) => {
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ billingConditionId, actorRole: role, actorName }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({
        type: "error",
        title: "Invoice Generation Blocked",
        description: json.error,
      });
      return;
    }
    notify({
      type: "success",
      title: `Generated ${json.invoice.invoiceNumber}`,
    });
    await load();
    triggerRefresh();
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-lg border bg-card" />;
  }

  if (!data?.client) {
    return (
      <Card className="p-8 text-center">
        <p className="text-xs font-medium">Client not found.</p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/clients">Back to Clients</Link>
        </Button>
      </Card>
    );
  }

  const { client, revenueAtRisk, billingConditionsWithEligibility, employees } =
    data;
  const pendingWonDeal = client.deals?.find(
    (d) => d.stage === "WON" && !d.agreement
  );
  const totalContracted = client.agreements.reduce(
    (s, a) => s + a.contractValue,
    0
  );
  const totalPaid = client.invoices.reduce((s, i) => s + i.paidAmount, 0);
  const totalOutstanding = client.invoices.reduce(
    (s, i) => s + Math.max(0, i.amount - i.paidAmount),
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/clients"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            Clients
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight">
              {client.name}
            </h1>
            <StatusBadge status={client.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            {client.industry} · Primary Contact: {client.primaryContactName} (
            {client.primaryContactEmail})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRole("Customer")}
          >
            Open Customer Portal View
          </Button>
          {pendingWonDeal && (
            <Button size="sm" onClick={() => setAgreementModalOpen(true)}>
              <FileSignature className="h-3.5 w-3.5" aria-hidden="true" />
              Configure Agreement
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-3.5">
            <span className="text-[11px] text-muted-foreground">
              Contracted Value
            </span>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatINR(totalContracted)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <span className="text-[11px] text-muted-foreground">
              Collected Cash
            </span>
            <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatINR(totalPaid)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <span className="text-[11px] text-muted-foreground">
              Outstanding Invoices
            </span>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatINR(totalOutstanding)}
            </p>
          </CardContent>
        </Card>
        <Card
          className={
            revenueAtRisk > 0
              ? "border-rose-500/40 bg-rose-500/[0.04]"
              : undefined
          }
        >
          <CardContent className="p-3.5">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Revenue at Risk
            </span>
            <p
              className={`mt-1 text-xl font-semibold tabular-nums ${
                revenueAtRisk > 0 ? "text-rose-700 dark:text-rose-300" : ""
              }`}
            >
              {formatINR(revenueAtRisk)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="delivery">
        <TabsList className="flex-wrap">
          <TabsTrigger value="delivery">Delivery &amp; Milestones</TabsTrigger>
          <TabsTrigger value="finance">Agreements &amp; Billing</TabsTrigger>
          <TabsTrigger value="support">
            Support, Commitments &amp; Renewals
          </TabsTrigger>
          <TabsTrigger value="timeline">
            Activity Timeline ({client.activities.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="delivery" className="space-y-4">
          {client.agreements.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-xs font-medium">
                No active agreement configured yet.
              </p>
              {pendingWonDeal && (
                <Button
                  size="sm"
                  onClick={() => setAgreementModalOpen(true)}
                  className="mt-3"
                >
                  Configure Agreement Now
                </Button>
              )}
            </Card>
          ) : (
            client.agreements.map((agr) => (
              <Card key={agr.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {agr.code}
                        </span>
                        {agr.title}
                      </CardTitle>
                      <CardDescription>
                        Margin {agr.expectedMarginPct}% · Cost{" "}
                        {formatINR(agr.estimatedDeliveryCost)} ·{" "}
                        {agr.termsSummary}
                      </CardDescription>
                    </div>
                    <StatusBadge status={agr.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {agr.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="space-y-2.5 rounded-md border p-3.5"
                    >
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold">
                              {ms.title}
                            </span>
                            <StatusBadge status={ms.status} />
                            {ms.submissionCount > 0 && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                                Submissions: {ms.submissionCount}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            Owner: {ms.responsibleEmployee.name} · Due{" "}
                            {formatDate(ms.dueDate)} · Criteria:{" "}
                            {ms.acceptanceCriteria}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="shrink-0"
                        >
                          <Link to="/delivery">
                            <Send className="h-3 w-3" aria-hidden="true" />
                            Manage in Delivery
                          </Link>
                        </Button>
                      </div>

                      {ms.status === "REJECTED" && ms.rejectionReason && (
                        <div className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-700 dark:text-rose-300">
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-semibold">
                              Customer Rejection Reason
                            </p>
                            <p>{ms.rejectionReason}</p>
                          </div>
                        </div>
                      )}

                      {ms.tasks?.length > 0 && (
                        <div className="space-y-1.5 border-t pt-2">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Actionable Tasks ({ms.tasks.length})
                          </p>
                          {ms.tasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 rounded bg-muted/40 px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleTaskDone(t.id, t.status)}
                                  className="text-muted-foreground hover:text-primary"
                                  aria-label={`Toggle task ${t.title}`}
                                >
                                  <CheckCircle2
                                    className={`h-3.5 w-3.5 ${
                                      t.status === "DONE"
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : ""
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                                <span
                                  className={
                                    t.status === "DONE"
                                      ? "line-through text-muted-foreground"
                                      : "font-medium"
                                  }
                                >
                                  {t.title}
                                </span>
                                {t.isCorrective && (
                                  <StatusBadge
                                    status="URGENT"
                                    labelOverride="Corrective"
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-muted-foreground">
                                  {t.assignee.name}
                                </span>
                                <StatusBadge status={t.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="finance" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Billing Schedule &amp; Eligibility</CardTitle>
              <CardDescription>
                Server enforces customer acceptance before milestone-linked invoices can be generated.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {billingConditionsWithEligibility.map((bc) => (
                <div
                  key={bc.id}
                  className="flex flex-col justify-between gap-2 rounded-md border p-3 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold">{bc.title}</span>
                      <StatusBadge status={bc.eligibility.state} />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {bc.eligibility.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatINR(bc.amount)}
                    </span>
                    {bc.invoice ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link to="/finance">
                          {bc.invoice.invoiceNumber} ({bc.invoice.status})
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant={bc.eligibility.eligible ? "default" : "secondary"}
                        onClick={() => generateInvoice(bc.id)}
                      >
                        <ReceiptIndianRupee
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Generate Invoice
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Issued Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {client.invoices.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No invoices issued yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="pb-2 font-medium">Invoice #</th>
                        <th className="pb-2 font-medium">Issued</th>
                        <th className="pb-2 font-medium">Amount</th>
                        <th className="pb-2 font-medium">Paid</th>
                        <th className="pb-2 font-medium">Balance</th>
                        <th className="pb-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {client.invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 font-mono font-medium">
                            {inv.invoiceNumber}
                          </td>
                          <td className="py-2.5 tabular-nums text-muted-foreground">
                            {formatDate(inv.issuedAt)}
                          </td>
                          <td className="py-2.5 tabular-nums font-medium">
                            {formatINR(inv.amount)}
                          </td>
                          <td className="py-2.5 tabular-nums">
                            {formatINR(inv.paidAmount)}
                          </td>
                          <td className="py-2.5 tabular-nums font-semibold">
                            {formatINR(inv.amount - inv.paidAmount)}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge status={inv.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="support" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Support Tickets ({client.tickets.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {client.tickets.length === 0 ? (
                <p className="text-xs text-muted-foreground">No tickets.</p>
              ) : (
                client.tickets.map((t) => (
                  <div key={t.id} className="rounded-md border p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-muted-foreground">
                        {t.ticketNumber}
                      </span>
                      <div className="flex gap-1.5">
                        <StatusBadge status={t.priority} />
                        <StatusBadge status={t.status} />
                      </div>
                    </div>
                    <p className="mt-1 font-semibold">{t.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Assignee: {t.assignee.name} · Due {formatDate(t.dueDate)}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>
                Commitments &amp; Renewals (
                {client.commitments.length + client.renewalReminders.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {client.commitments.map((c) => (
                <div key={c.id} className="rounded-md border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{c.title}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Owner: {c.owner.name} · Due {formatDate(c.dueDate)}
                  </p>
                </div>
              ))}
              {client.renewalReminders.map((r) => (
                <div key={r.id} className="rounded-md border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      Renewal ({formatINR(r.estimatedValue)})
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Target Date: {formatDate(r.renewalDate)} · Owner:{" "}
                    {r.owner.name}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="timeline">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Shared Client Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3 border-l pl-4">
                {client.activities.map((act) => (
                  <li key={act.id} className="relative space-y-0.5">
                    <span
                      className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>
                        {act.actorName} · {act.actorRole}
                      </span>
                      <span className="tabular-nums">
                        {formatRelativeTime(act.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs font-semibold">{act.title}</p>
                    {act.detail && (
                      <p className="text-[11px] text-muted-foreground">
                        {act.detail}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {pendingWonDeal && (
        <ConfigureAgreementDialog
          open={agreementModalOpen}
          onOpenChange={setAgreementModalOpen}
          clientId={client.id}
          clientName={client.name}
          dealId={pendingWonDeal.id}
          defaultValue={pendingWonDeal.contractValue}
          defaultCost={pendingWonDeal.estimatedDeliveryCost}
          employees={employees}
          onCreated={load}
        />
      )}
    </div>
  );
}
