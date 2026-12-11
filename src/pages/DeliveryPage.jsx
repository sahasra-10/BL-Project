import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Send,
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
import { Input, SelectField, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/components/providers/app-context";
import { formatDate, formatINR } from "@/lib/format";

export default function DeliveryPage() {
  const { role, actorName, notify, refreshTick, triggerRefresh, setRole } =
    useApp();
  const [data, setData] = useState({
    milestones: [],
    tasks: [],
    handoffs: [],
    employees: [],
  });
  const [loading, setLoading] = useState(true);

  const [submitMilestone, setSubmitMilestone] = useState(null);
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [resolveCorrective, setResolveCorrective] = useState(true);

  const [handoffTarget, setHandoffTarget] = useState(null);
  const [toEmployeeId, setToEmployeeId] = useState("");
  const [handoffReason, setHandoffReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/milestones", { cache: "no-store" });
      const json = await res.json();
      setData({
        milestones: json.milestones ?? [],
        tasks: json.tasks ?? [],
        handoffs: json.handoffs ?? [],
        employees: json.employees ?? [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const openSubmitDialog = (ms) => {
    setSubmitMilestone(ms);
    setSubmissionNotes(
      ms.status === "REJECTED"
        ? "Resolved GST tax-slab mapping on bundled SKUs and verified multi-store checkout test log."
        : "Completed all deliverable checks against acceptance criteria."
    );
    setResolveCorrective(true);
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    if (!submitMilestone) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/milestones/${submitMilestone.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionNotes,
          resolveCorrectiveTasks: resolveCorrective,
          actorRole: role,
          actorName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Submission failed");

      notify({
        type: "success",
        title:
          submitMilestone.status === "REJECTED"
            ? "Corrected work resubmitted"
            : "Milestone submitted for review",
        description: "Switch to Customer role to accept or reject in Portal.",
      });
      setSubmitMilestone(null);
      await load();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Submission blocked",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTaskStatus = async (task) => {
    const next =
      task.status === "TODO"
        ? "IN_PROGRESS"
        : task.status === "IN_PROGRESS"
          ? "DONE"
          : "TODO";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Task moved to ${next}` });
      await load();
      triggerRefresh();
    }
  };

  const openHandoffDialog = (
    entityType,
    id,
    title,
    currentOwnerId,
    currentOwnerName
  ) => {
    setHandoffTarget({
      entityType,
      id,
      title,
      currentOwnerId,
      currentOwnerName,
    });
    const firstOther = data.employees.find((e) => e.id !== currentOwnerId);
    setToEmployeeId(firstOther?.id ?? "");
    setHandoffReason("");
  };

  const initiateHandoff = async (e) => {
    e.preventDefault();
    if (!handoffTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/handoffs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: handoffTarget.entityType,
          milestoneId:
            handoffTarget.entityType === "MILESTONE"
              ? handoffTarget.id
              : undefined,
          taskId:
            handoffTarget.entityType === "TASK" ? handoffTarget.id : undefined,
          toEmployeeId,
          reason: handoffReason,
          actorRole: role,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Handoff request failed");
      notify({
        type: "info",
        title: "Handoff request sent",
        description: `Ownership stays with ${handoffTarget.currentOwnerName} until receiving employee accepts.`,
      });
      setHandoffTarget(null);
      await load();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Handoff failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const respondHandoff = async (handoffId, decision) => {
    const res = await fetch(`/api/handoffs/${handoffId}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify({
        type: "error",
        title: "Could not respond",
        description: json.error,
      });
      return;
    }
    notify({
      type: decision === "ACCEPT" ? "success" : "info",
      title:
        decision === "ACCEPT"
          ? "Responsibility accepted — ownership transferred"
          : "Handoff declined — ownership unchanged",
    });
    await load();
    triggerRefresh();
  };

  const pendingHandoffs = data.handoffs.filter((h) => h.status === "PENDING");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Delivery &amp; Ownership Handoffs
          </h1>
          <p className="text-xs text-muted-foreground">
            Submit milestones for customer acceptance, resolve corrective tasks, and transfer ownership with explicit acceptance.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRole("Customer")}
          asChild
        >
          <Link to="/portal">Preview Customer Portal</Link>
        </Button>
      </div>

      <Tabs defaultValue="milestones">
        <TabsList>
          <TabsTrigger value="milestones">
            Milestones ({data.milestones.length})
          </TabsTrigger>
          <TabsTrigger value="tasks">
            Actionable Tasks ({data.tasks.length})
          </TabsTrigger>
          <TabsTrigger value="handoffs">
            Handoffs ({pendingHandoffs.length} pending)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="milestones" className="space-y-3">
          {loading ? (
            <div className="h-48 animate-pulse rounded-lg border bg-card" />
          ) : data.milestones.length === 0 ? (
            <Card className="p-8 text-center text-xs text-muted-foreground">
              No delivery milestones found. Activate an agreement from a Won deal first.
            </Card>
          ) : (
            data.milestones.map((ms) => {
              const linkedAmount = ms.billingConditions.reduce(
                (s, b) => s + b.amount,
                0
              );
              const canSubmit =
                ms.status === "PENDING" ||
                ms.status === "IN_PROGRESS" ||
                ms.status === "REJECTED";
              return (
                <Card
                  key={ms.id}
                  className={
                    ms.status === "REJECTED" ? "border-rose-500/40" : undefined
                  }
                >
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/clients/${ms.client.id}`}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            {ms.client.name}
                          </Link>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {ms.agreement.code}
                          </span>
                          <StatusBadge status={ms.status} />
                          {ms.submissionCount > 0 && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                              Attempt #{ms.submissionCount}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-foreground">
                          {ms.title}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {ms.description}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-muted-foreground">
                          <span>
                            Owner:{" "}
                            <strong className="font-medium text-foreground">
                              {ms.responsibleEmployee.name}
                            </strong>
                          </span>
                          <span className="tabular-nums">
                            Due: {formatDate(ms.dueDate)}
                          </span>
                          <span>Criteria: {ms.acceptanceCriteria}</span>
                          {linkedAmount > 0 && (
                            <span className="font-semibold tabular-nums text-foreground">
                              Linked Billing: {formatINR(linkedAmount)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            openHandoffDialog(
                              "MILESTONE",
                              ms.id,
                              ms.title,
                              ms.responsibleEmployeeId,
                              ms.responsibleEmployee.name
                            )
                          }
                        >
                          <ArrowRightLeft
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Handoff
                        </Button>
                        {canSubmit && (
                          <Button size="sm" onClick={() => openSubmitDialog(ms)}>
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            {ms.status === "REJECTED"
                              ? "Correct & Resubmit"
                              : "Submit for Review"}
                          </Button>
                        )}
                      </div>
                    </div>

                    {ms.status === "REJECTED" && ms.rejectionReason && (
                      <div className="flex items-start gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5">
                          <p className="font-semibold">
                            Customer Rejected Delivery (Billing Milestone Blocked)
                          </p>
                          <p>{ms.rejectionReason}</p>
                        </div>
                      </div>
                    )}

                    {ms.handoffs?.length > 0 && (
                      <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                        Pending Handoff: {ms.handoffs[0].fromEmployee.name} →{" "}
                        {ms.handoffs[0].toEmployee.name} (ownership stays with{" "}
                        {ms.handoffs[0].fromEmployee.name} until accepted)
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="tasks">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                Delivery &amp; Corrective Tasks
              </CardTitle>
              <CardDescription>
                Click status button to advance task progress or initiate an ownership handoff.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.tasks.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No tasks yet.
                </p>
              ) : (
                <div className="divide-y">
                  {data.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold">{t.title}</span>
                          {t.isCorrective && (
                            <StatusBadge
                              status="URGENT"
                              labelOverride="Corrective Task"
                            />
                          )}
                          <StatusBadge status={t.priority} />
                          <StatusBadge status={t.status} />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {t.client.name}
                          {t.milestone ? ` · ${t.milestone.title}` : ""} · Owner:{" "}
                          <strong className="text-foreground">
                            {t.assignee.name}
                          </strong>{" "}
                          · Due {formatDate(t.dueDate)}
                        </p>
                        {t.handoffs?.length > 0 && (
                          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            Pending handoff to {t.handoffs[0].toEmployee.name}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            openHandoffDialog(
                              "TASK",
                              t.id,
                              t.title,
                              t.assigneeId,
                              t.assignee.name
                            )
                          }
                        >
                          <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                          Handoff
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleTaskStatus(t)}
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          {t.status === "DONE" ? "Reopen" : "Advance Status"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="handoffs">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Ownership Handoff Queue</CardTitle>
              <CardDescription>
                Receiving employees must explicitly accept responsibility before ownership transfers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.handoffs.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No ownership handoffs requested yet.
                </p>
              ) : (
                data.handoffs.map((ho) => {
                  const target = ho.milestone ?? ho.task;
                  return (
                    <div
                      key={ho.id}
                      className="flex flex-col justify-between gap-3 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                            {ho.entityType}
                          </span>
                          <span className="text-xs font-semibold">
                            {target?.title ?? "Work item"}
                          </span>
                          <StatusBadge status={ho.status} />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {ho.fromEmployee.name} →{" "}
                          <strong className="text-foreground">
                            {ho.toEmployee.name}
                          </strong>{" "}
                          · Reason: {ho.reason}
                        </p>
                      </div>
                      {ho.status === "PENDING" && (
                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() => respondHandoff(ho.id, "ACCEPT")}
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Accept Responsibility
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => respondHandoff(ho.id, "DECLINE")}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Decline
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(submitMilestone)}
        onOpenChange={(open) => !open && setSubmitMilestone(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {submitMilestone?.status === "REJECTED"
                ? "Correct & Resubmit Milestone"
                : "Submit Milestone for Customer Review"}
            </DialogTitle>
            <DialogDescription>
              {submitMilestone?.client?.name} — {submitMilestone?.title}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitWork} className="space-y-3">
            {submitMilestone?.status === "REJECTED" &&
              submitMilestone?.rejectionReason && (
                <div className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-700 dark:text-rose-300">
                  <strong>Previous Rejection:</strong>{" "}
                  {submitMilestone.rejectionReason}
                </div>
              )}

            <div className="space-y-1">
              <label htmlFor="sub-notes" className="text-xs font-medium">
                Delivery &amp; Verification Notes
              </label>
              <Textarea
                id="sub-notes"
                required
                value={submissionNotes}
                onChange={(e) => setSubmissionNotes(e.target.value)}
                placeholder="Summarize completed deliverables and test evidence..."
              />
            </div>

            {submitMilestone?.tasks?.some(
              (t) => t.isCorrective && t.status !== "DONE"
            ) && (
              <label className="flex items-center gap-2 rounded-md border bg-muted/40 p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={resolveCorrective}
                  onChange={(e) => setResolveCorrective(e.target.checked)}
                />
                <span>
                  Mark open corrective task(s) as completed upon resubmission
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmitMilestone(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Submitting..."
                  : submitMilestone?.status === "REJECTED"
                    ? "Resubmit to Customer"
                    : "Submit for Acceptance"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(handoffTarget)}
        onOpenChange={(open) => !open && setHandoffTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Initiate Ownership Handoff</DialogTitle>
            <DialogDescription>
              Ownership of &ldquo;{handoffTarget?.title}&rdquo; remains with{" "}
              {handoffTarget?.currentOwnerName} until the receiving employee accepts.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={initiateHandoff} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="ho-to" className="text-xs font-medium">
                Receiving Employee
              </label>
              <SelectField
                id="ho-to"
                required
                value={toEmployeeId}
                onChange={(e) => setToEmployeeId(e.target.value)}
              >
                {data.employees
                  .filter((e) => e.id !== handoffTarget?.currentOwnerId)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.title})
                    </option>
                  ))}
              </SelectField>
            </div>
            <div className="space-y-1">
              <label htmlFor="ho-reason" className="text-xs font-medium">
                Handoff Context &amp; Reason
              </label>
              <Input
                id="ho-reason"
                required
                value={handoffReason}
                onChange={(e) => setHandoffReason(e.target.value)}
                placeholder="Explain what the receiving owner needs to verify or execute..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setHandoffTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Sending..." : "Request Handoff"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
