import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CreditCard,
  Lock,
  ReceiptIndianRupee,
  ShieldAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, SelectField } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApp } from "@/components/providers/app-context";
import { formatDate, formatINR } from "@/lib/format";

export default function FinancePage() {
  const { role, actorName, notify, refreshTick, triggerRefresh, resetDemo, resetting } =
    useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer (NEFT)");
  const [payReference, setPayReference] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/finance", { cache: "no-store" });
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const handleGenerateInvoice = async (bc) => {
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        billingConditionId: bc.id,
        actorRole: role,
        actorName,
      }),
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
      title: `Issued ${json.invoice.invoiceNumber}`,
      description: `${formatINR(json.invoice.amount)} for ${bc.agreement.client.name}.`,
    });
    await load();
    triggerRefresh();
  };

  const openPaymentModal = (inv) => {
    const remaining = inv.amount - inv.paidAmount;
    setPaymentInvoice(inv);
    setPayAmount(String(remaining));
    setPayMethod("Bank Transfer (NEFT)");
    setPayReference(`UTR-${Date.now().toString().slice(-6)}`);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!paymentInvoice) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${paymentInvoice.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payAmount),
          method: payMethod,
          reference: payReference,
          actorRole: role,
          actorName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Payment failed");
      notify({
        type: "success",
        title: "Payment recorded",
        description: `${formatINR(Number(payAmount))} applied to ${paymentInvoice.invoiceNumber}.`,
      });
      setPaymentInvoice(null);
      await load();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Payment error",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !data) {
    return <div className="h-64 animate-pulse rounded-lg border bg-card" />;
  }

  const {
    summary,
    billingConditions = [],
    invoices = [],
    revenueAtRiskItems = [],
  } = data;

  // Derive chart datasets client-side if API response predates or omits them
  const derivedCollectionMix =
    Array.isArray(data.collectionMix) && data.collectionMix.length > 0
      ? data.collectionMix
      : (() => {
          const eligibleUnbilled = billingConditions
            .filter((c) => c.eligibility?.eligible)
            .reduce((s, c) => s + c.amount, 0);
          return [
            { name: "Collected", value: summary.totalCollected || 0, color: "#10b981" },
            { name: "Outstanding", value: summary.totalOutstanding || 0, color: "#f59e0b" },
            { name: "Eligible Unbilled", value: eligibleUnbilled, color: "#0284c7" },
            { name: "At Risk", value: summary.revenueAtRisk || 0, color: "#e11d48" },
          ].filter((item) => item.value > 0);
        })();

  const derivedClientFinancials =
    Array.isArray(data.clientFinancials) && data.clientFinancials.length > 0
      ? data.clientFinancials
      : (() => {
          const map = new Map();
          for (const bc of billingConditions) {
            const client = bc.agreement?.client;
            if (!client) continue;
            if (!map.has(client.id)) {
              map.set(client.id, {
                clientName: client.name,
                contracted: 0,
                collected: 0,
                outstanding: 0,
                atRisk: 0,
              });
            }
            map.get(client.id).contracted += bc.amount;
          }
          for (const inv of invoices) {
            const client = inv.client;
            if (!client) continue;
            if (!map.has(client.id)) {
              map.set(client.id, {
                clientName: client.name,
                contracted: 0,
                collected: 0,
                outstanding: 0,
                atRisk: 0,
              });
            }
            const entry = map.get(client.id);
            entry.collected += inv.paidAmount;
            entry.outstanding += Math.max(0, inv.amount - inv.paidAmount);
          }
          for (const risk of revenueAtRiskItems) {
            const entry = map.get(risk.clientId);
            if (entry) entry.atRisk += risk.amount;
          }
          return Array.from(map.values());
        })();

  const collectionMix = derivedCollectionMix;
  const clientFinancials = derivedClientFinancials;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          Finance &amp; Milestone Billing
        </h1>
        <p className="text-xs text-muted-foreground">
          Generate invoices against eligible agreement milestones, enforce customer acceptance gates, and record payments.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Total Invoiced</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums">
              {formatINR(summary.totalInvoiced)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Collected Cash</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatINR(summary.totalCollected)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">
              Outstanding Balance
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums">
              {formatINR(summary.totalOutstanding)}
            </p>
          </CardContent>
        </Card>
        <Card
          className={
            summary.revenueAtRisk > 0
              ? "border-rose-500/40 bg-rose-500/[0.04]"
              : undefined
          }
        >
          <CardContent className="p-4">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Revenue at Risk
            </span>
            <p
              className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                summary.revenueAtRisk > 0
                  ? "text-rose-700 dark:text-rose-300"
                  : ""
              }`}
            >
              {formatINR(summary.revenueAtRisk)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Revenue Collection Mix</CardTitle>
            <CardDescription>
              Collected cash, unpaid invoices, eligible unbilled, and blocked revenue at risk.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {collectionMix.length === 0 ? (
              <div className="flex flex-col justify-between gap-4 rounded-md border border-dashed bg-muted/30 p-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-foreground">
                    Awaiting First Activated Agreement
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Billing tranches appear here once a Won deal activates an agreement (e.g. Meridian Retail ₹80,000 activation + ₹1,20,000 delivery acceptance).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={resetting}
                    onClick={() => resetDemo("default")}
                  >
                    {resetting ? "Restoring..." : "Load Meridian Demo Data"}
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/pipeline">Open Pipeline</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={collectionMix}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={74}
                        paddingAngle={3}
                      >
                        {collectionMix.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          borderColor: "hsl(var(--border))",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                        formatter={(value) => formatINR(value)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5">
                  {collectionMix.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="text-muted-foreground">{item.name}</span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatINR(item.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Client Billing vs Collected &amp; At-Risk</CardTitle>
            <CardDescription>
              Per-client contracted revenue compared against collected cash and blocked milestones.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56 pt-2">
            {clientFinancials.length === 0 ? (
              <div className="flex h-full flex-col justify-between rounded-md border border-dashed bg-muted/30 p-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    How Milestone-Gated Billing Works
                  </p>
                  <div className="grid gap-1.5 text-[11px] text-muted-foreground">
                    <div className="flex items-center justify-between rounded border bg-card px-2.5 py-1.5">
                      <span>1. Agreement Activation</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        Eligible immediately
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded border bg-card px-2.5 py-1.5">
                      <span>2. Delivery Acceptance</span>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                        Gated by customer sign-off
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded border bg-card px-2.5 py-1.5">
                      <span>3. Disputed / Overdue</span>
                      <span className="font-mono font-semibold text-rose-700 dark:text-rose-300">
                        Flagged as Revenue at Risk
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  to="/clients"
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  View Clients &amp; Agreements →
                </Link>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={clientFinancials}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="hsl(var(--border))"
                  />
                  <XAxis
                    dataKey="clientName"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted) / 0.5)" }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(value) => formatINR(value)}
                  />
                  <Bar
                    dataKey="contracted"
                    name="Contracted"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="collected"
                    name="Collected"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="atRisk"
                    name="At Risk"
                    fill="#e11d48"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Agreement Billing Schedule</CardTitle>
          <CardDescription>
            Invoices tied to customer acceptance remain blocked until the linked milestone is accepted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {billingConditions.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No agreement billing conditions configured yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="pb-2.5 font-medium">Client &amp; Agreement</th>
                    <th className="pb-2.5 font-medium">Billing Milestone</th>
                    <th className="pb-2.5 font-medium">Trigger &amp; Gate</th>
                    <th className="pb-2.5 font-medium">Amount</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {billingConditions.map((bc) => (
                    <tr key={bc.id} className="hover:bg-muted/40">
                      <td className="py-3">
                        <Link
                          to={`/clients/${bc.agreement.client.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {bc.agreement.client.name}
                        </Link>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {bc.agreement.code}
                        </p>
                      </td>
                      <td className="py-3 font-medium">{bc.title}</td>
                      <td className="py-3 text-[11px] text-muted-foreground">
                        {bc.eligibility.reason}
                      </td>
                      <td className="py-3 font-semibold tabular-nums">
                        {formatINR(bc.amount)}
                      </td>
                      <td className="py-3">
                        <StatusBadge status={bc.eligibility.state} />
                      </td>
                      <td className="py-3 text-right">
                        {bc.invoice ? (
                          <span className="font-mono text-[11px] font-medium text-muted-foreground">
                            {bc.invoice.invoiceNumber}
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant={
                              bc.eligibility.eligible ? "default" : "secondary"
                            }
                            onClick={() => handleGenerateInvoice(bc)}
                          >
                            {bc.eligibility.eligible ? (
                              <ReceiptIndianRupee
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Generate Invoice
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Issued Invoices &amp; Payments</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No invoices issued yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="pb-2.5 font-medium">Invoice #</th>
                    <th className="pb-2.5 font-medium">Client</th>
                    <th className="pb-2.5 font-medium">Total</th>
                    <th className="pb-2.5 font-medium">Paid</th>
                    <th className="pb-2.5 font-medium">Outstanding</th>
                    <th className="pb-2.5 font-medium">Due Date</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((inv) => {
                    const balance = Math.max(0, inv.amount - inv.paidAmount);
                    return (
                      <tr key={inv.id} className="hover:bg-muted/40">
                        <td className="py-3 font-mono font-semibold">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3">
                          <Link
                            to={`/clients/${inv.client.id}`}
                            className="font-medium hover:text-primary hover:underline"
                          >
                            {inv.client.name}
                          </Link>
                        </td>
                        <td className="py-3 tabular-nums font-medium">
                          {formatINR(inv.amount)}
                        </td>
                        <td className="py-3 tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatINR(inv.paidAmount)}
                        </td>
                        <td className="py-3 tabular-nums font-semibold">
                          {formatINR(balance)}
                        </td>
                        <td className="py-3 tabular-nums text-muted-foreground">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="py-3">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="py-3 text-right">
                          {inv.status !== "PAID" ? (
                            <Button
                              size="sm"
                              onClick={() => openPaymentModal(inv)}
                            >
                              <CreditCard
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Record Payment
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {revenueAtRiskItems.length > 0 && (
        <Card className="border-rose-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-rose-700 dark:text-rose-300">
              Revenue at Risk (Blocked Unissued Billing Milestones)
            </CardTitle>
            <CardDescription>
              Deduplicated by billing milestone ID so disputed/overdue combinations are never double-counted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {revenueAtRiskItems.map((item) => (
              <div
                key={item.billingConditionId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rose-500/20 bg-rose-500/[0.04] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold">{item.clientName}</span> —{" "}
                  {item.milestoneTitle} ({item.riskReasons.join(", ")})
                </div>
                <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                  {formatINR(item.amount)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(paymentInvoice)}
        onOpenChange={(open) => !open && setPaymentInvoice(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Record Payment — {paymentInvoice?.invoiceNumber}
            </DialogTitle>
            <DialogDescription>
              Outstanding balance:{" "}
              {paymentInvoice
                ? formatINR(paymentInvoice.amount - paymentInvoice.paidAmount)
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitPayment} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="pay-amount" className="text-xs font-medium">
                Payment Amount (INR)
              </label>
              <Input
                id="pay-amount"
                type="number"
                required
                min={1}
                max={
                  paymentInvoice
                    ? paymentInvoice.amount - paymentInvoice.paidAmount
                    : undefined
                }
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pay-method" className="text-xs font-medium">
                Payment Method
              </label>
              <SelectField
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                <option value="Bank Transfer (NEFT)">
                  Bank Transfer (NEFT)
                </option>
                <option value="Bank Transfer (RTGS)">
                  Bank Transfer (RTGS)
                </option>
                <option value="Wire / IMPS">Wire / IMPS</option>
                <option value="Cheque">Cheque</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <label htmlFor="pay-ref" className="text-xs font-medium">
                UTR / Reference Number
              </label>
              <Input
                id="pay-ref"
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="UTR-MER-..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaymentInvoice(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Recording..." : "Record Payment"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
