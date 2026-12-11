import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ReceiptIndianRupee,
  RotateCcw,
  XCircle,
} from "lucide-react";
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
import { SelectField, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApp } from "@/components/providers/app-context";
import { formatDate, formatINR } from "@/lib/format";

export default function CustomerPortalPage() {
  const { notify, refreshTick, triggerRefresh, setRole } = useApp();
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [loading, setLoading] = useState(true);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/portal", { cache: "no-store" });
      const json = await res.json();
      const list = json.clients ?? [];
      setClients(list);
      setSelectedClientId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        const meridian = list.find((c) =>
          c.name.toLowerCase().includes("meridian")
        );
        return meridian?.id ?? list[0]?.id ?? "";
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const activeClient =
    clients.find((c) => c.id === selectedClientId) ?? clients[0] ?? null;

  const handleDecision = async (milestoneId, decision, reason) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/milestones/${milestoneId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reason,
          actorRole: "Customer",
          actorName: activeClient?.primaryContactName ?? "Customer Reviewer",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Review failed");

      if (decision === "ACCEPT") {
        notify({
          type: "success",
          title: "Delivery accepted",
          description:
            json.unlockedAmount > 0
              ? `Billing milestone of ${formatINR(json.unlockedAmount)} is now eligible for invoicing.`
              : "Milestone marked accepted.",
        });
      } else {
        notify({
          type: "error",
          title: "Delivery rejected — Corrective task created",
          description:
            json.atRiskAmount > 0
              ? `${formatINR(json.atRiskAmount)} moved to Revenue at Risk and invoice generation blocked.`
              : "Corrective task assigned to delivery owner.",
        });
      }
      setRejectTarget(null);
      setRejectReason("");
      await load();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Action failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              Demo Customer Perspective
            </span>
            <h1 className="text-base font-semibold tracking-tight">
              Customer Delivery Acceptance Portal
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Review submitted deliverables, inspect acceptance criteria, accept work to unlock billing, or reject with a reason.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {clients.length > 0 && (
            <SelectField
              aria-label="Select customer account"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-52"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.primaryContactName})
                </option>
              ))}
            </SelectField>
          )}
          <Button variant="outline" size="sm" onClick={() => setRole("Finance")}>
            Exit to Internal View
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="h-56 animate-pulse rounded-lg border bg-card" />
      ) : !activeClient ? (
        <Card className="p-8 text-center text-xs text-muted-foreground">
          No active client portal accounts available yet.
        </Card>
      ) : (
        <div className="space-y-5">
          {activeClient.agreements.map((agr) => (
            <div key={agr.id} className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <FileCheck2
                          className="h-4 w-4 text-primary"
                          aria-hidden="true"
                        />
                        {agr.title}
                      </CardTitle>
                      <CardDescription>
                        {agr.code} · Contract Value {formatINR(agr.contractValue)} ·{" "}
                        {agr.termsSummary}
                      </CardDescription>
                    </div>
                    <StatusBadge status={agr.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {agr.milestones.map((ms) => {
                    const linkedCondition = ms.billingConditions?.[0];
                    const isResubmission =
                      ms.submissionCount >= 2 && ms.status === "SUBMITTED";
                    return (
                      <div key={ms.id} className="space-y-3 rounded-lg border p-4">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold">{ms.title}</h3>
                              <StatusBadge status={ms.status} />
                              {isResubmission && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                                  <RotateCcw
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Resubmitted Work (Attempt #{ms.submissionCount})
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {ms.description}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Acceptance Criteria:{" "}
                              <strong className="font-medium text-foreground">
                                {ms.acceptanceCriteria}
                              </strong>{" "}
                              · Delivery Lead: {ms.responsibleEmployee.name} · Due{" "}
                              {formatDate(ms.dueDate)}
                            </p>
                          </div>

                          {linkedCondition && (
                            <div className="shrink-0 rounded-md border bg-muted/40 px-3 py-2 text-right">
                              <span className="block text-[10px] text-muted-foreground">
                                Linked Billing Milestone
                              </span>
                              <span className="text-sm font-semibold tabular-nums">
                                {formatINR(linkedCondition.amount)}
                              </span>
                            </div>
                          )}
                        </div>

                        {ms.submissionNotes && (
                          <div className="rounded-md bg-muted/50 p-3 text-xs">
                            <span className="block text-[11px] font-semibold text-foreground">
                              Delivery Submission Notes
                            </span>
                            <p className="mt-0.5 text-muted-foreground">
                              {ms.submissionNotes}
                            </p>
                          </div>
                        )}

                        {ms.rejectionReason && (
                          <div className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                            <AlertTriangle
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="font-semibold">
                                {ms.status === "SUBMITTED"
                                  ? "Prior Rejection Reason (Addressed in Resubmission)"
                                  : "Rejected by Customer"}
                              </p>
                              <p>{ms.rejectionReason}</p>
                            </div>
                          </div>
                        )}

                        {ms.status === "SUBMITTED" && (
                          <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-3">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={submitting}
                              onClick={() => {
                                setRejectTarget(ms);
                                setRejectReason("");
                              }}
                              className="border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Reject with Reason
                            </Button>
                            <Button
                              size="sm"
                              disabled={submitting}
                              onClick={() => handleDecision(ms.id, "ACCEPT")}
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Accept Delivery
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          ))}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ReceiptIndianRupee className="h-4 w-4" aria-hidden="true" />
                Your Invoices
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activeClient.invoices.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No invoices issued yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="pb-2 font-medium">Invoice #</th>
                        <th className="pb-2 font-medium">Amount</th>
                        <th className="pb-2 font-medium">Paid</th>
                        <th className="pb-2 font-medium">Due Date</th>
                        <th className="pb-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {activeClient.invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 font-mono font-medium">
                            {inv.invoiceNumber}
                          </td>
                          <td className="py-2.5 tabular-nums font-semibold">
                            {formatINR(inv.amount)}
                          </td>
                          <td className="py-2.5 tabular-nums">
                            {formatINR(inv.paidAmount)}
                          </td>
                          <td className="py-2.5 tabular-nums text-muted-foreground">
                            {formatDate(inv.dueDate)}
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
        </div>
      )}

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Delivery Milestone</DialogTitle>
            <DialogDescription>
              Provide a specific reason for rejecting &ldquo;{rejectTarget?.title}
              &rdquo;. This automatically creates a corrective task and holds linked billing.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rejectTarget) {
                handleDecision(rejectTarget.id, "REJECT", rejectReason);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <label htmlFor="rej-reason" className="text-xs font-medium">
                Rejection Reason
              </label>
              <Textarea
                id="rej-reason"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Describe what failed acceptance criteria..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={submitting || !rejectReason.trim()}
              >
                {submitting ? "Submitting..." : "Confirm Rejection"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
