import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  Handshake,
  LifeBuoy,
  ListPlus,
  Plus,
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
import { formatDate, formatINR, formatRelativeTime } from "@/lib/format";

export default function SupportPage() {
  const { role, actorName, notify, refreshTick, triggerRefresh } = useApp();
  const [data, setData] = useState({
    tickets: [],
    followUps: [],
    commitments: [],
    renewals: [],
    activities: [],
    clients: [],
    employees: [],
  });
  const [loading, setLoading] = useState(true);
  const [modalKind, setModalKind] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    clientId: "",
    title: "",
    description: "",
    priority: "HIGH",
    assigneeId: "",
    dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    committedBy: "Priya Nair (Delivery Lead)",
    estimatedValue: "240000",
  });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/support", { cache: "no-store" });
      const json = await res.json();
      setData(json);
      setForm((prev) => ({
        ...prev,
        clientId: prev.clientId || json.clients?.[0]?.id || "",
        assigneeId: prev.assigneeId || json.employees?.[0]?.id || "",
      }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!modalKind) return;
    setSubmitting(true);
    try {
      let res;
      if (modalKind === "FOLLOWUP") {
        res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: form.clientId,
            title: form.title,
            description: form.description,
            priority: form.priority,
            assigneeId: form.assigneeId,
            dueDate: form.dueDate,
            isFollowUp: true,
            actorRole: role,
            actorName,
          }),
        });
      } else {
        res = await fetch("/api/support", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: modalKind,
            clientId: form.clientId,
            title: form.title,
            description: form.description,
            priority: form.priority,
            assigneeId: form.assigneeId,
            ownerId: form.assigneeId,
            dueDate: form.dueDate,
            renewalDate: form.dueDate,
            committedBy: form.committedBy,
            estimatedValue: Number(form.estimatedValue),
            notes: form.description,
            actorRole: role,
            actorName,
          }),
        });
      }

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Creation failed");
      notify({ type: "success", title: "Record saved" });
      setModalKind(null);
      setForm((f) => ({ ...f, title: "", description: "" }));
      await load();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateTicketStatus = async (id, status) => {
    const res = await fetch(`/api/support/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Ticket updated to ${status}` });
      await load();
      triggerRefresh();
    }
  };

  const updateCommitmentStatus = async (id, status) => {
    const res = await fetch(`/api/support/commitments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Commitment marked ${status}` });
      await load();
      triggerRefresh();
    }
  };

  const updateRenewalStatus = async (id, status) => {
    const res = await fetch(`/api/support/renewals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Renewal marked ${status}` });
      await load();
      triggerRefresh();
    }
  };

  const toggleFollowUp = async (t) => {
    const next = t.status === "DONE" ? "TODO" : "DONE";
    const res = await fetch(`/api/tasks/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, actorRole: role, actorName }),
    });
    if (res.ok) {
      notify({ type: "success", title: `Follow-up marked ${next}` });
      await load();
      triggerRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Support, Commitments &amp; Renewals
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage support tickets, follow-up tasks, customer commitments, renewal reminders, and the shared activity ledger.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            onClick={() => setModalKind("TICKET")}
            disabled={data.clients.length === 0}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Ticket
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setModalKind("FOLLOWUP")}
            disabled={data.clients.length === 0}
          >
            <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Follow-up
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setModalKind("COMMITMENT")}
            disabled={data.clients.length === 0}
          >
            <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
            Commitment
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setModalKind("RENEWAL")}
            disabled={data.clients.length === 0}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            Renewal
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-lg border bg-card" />
      ) : (
        <Tabs defaultValue="tickets">
          <TabsList className="flex-wrap">
            <TabsTrigger value="tickets">
              Support Tickets ({data.tickets.length})
            </TabsTrigger>
            <TabsTrigger value="followups">
              Follow-ups ({data.followUps.length})
            </TabsTrigger>
            <TabsTrigger value="commitments">
              Commitments ({data.commitments.length})
            </TabsTrigger>
            <TabsTrigger value="renewals">
              Renewals ({data.renewals.length})
            </TabsTrigger>
            <TabsTrigger value="timeline">
              Shared Timeline ({data.activities.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tickets">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  Support Tickets
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.tickets.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No support tickets open.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b text-muted-foreground">
                          <th className="pb-2 font-medium">Ticket</th>
                          <th className="pb-2 font-medium">Client</th>
                          <th className="pb-2 font-medium">Priority</th>
                          <th className="pb-2 font-medium">Assignee</th>
                          <th className="pb-2 font-medium">Deadline</th>
                          <th className="pb-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.tickets.map((t) => (
                          <tr key={t.id} className="hover:bg-muted/40">
                            <td className="py-3">
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {t.ticketNumber}
                              </span>
                              <p className="font-semibold">{t.title}</p>
                            </td>
                            <td className="py-3">
                              <Link
                                to={`/clients/${t.client.id}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {t.client.name}
                              </Link>
                            </td>
                            <td className="py-3">
                              <StatusBadge status={t.priority} />
                            </td>
                            <td className="py-3">{t.assignee.name}</td>
                            <td className="py-3 tabular-nums text-muted-foreground">
                              {formatDate(t.dueDate)}
                            </td>
                            <td className="py-3">
                              <SelectField
                                aria-label={`Status for ${t.ticketNumber}`}
                                value={t.status}
                                onChange={(e) =>
                                  updateTicketStatus(t.id, e.target.value)
                                }
                                className="h-7 w-40 text-[11px]"
                              >
                                <option value="OPEN">Open</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="WAITING_ON_CUSTOMER">
                                  Waiting Customer
                                </option>
                                <option value="RESOLVED">Resolved</option>
                                <option value="CLOSED">Closed</option>
                              </SelectField>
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

          <TabsContent value="followups">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Follow-up Tasks</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.followUps.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No follow-up tasks created.
                  </p>
                ) : (
                  data.followUps.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-col justify-between gap-2 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">
                            {f.title}
                          </span>
                          <StatusBadge status={f.priority} />
                          <StatusBadge status={f.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {f.client.name} · Owner: {f.assignee.name} · Due{" "}
                          {formatDate(f.dueDate)}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleFollowUp(f)}
                      >
                        {f.status === "DONE" ? "Reopen" : "Mark Complete"}
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="commitments">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Customer Commitments</CardTitle>
                <CardDescription>
                  Explicit promises made across delivery and account leadership.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.commitments.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No commitments logged.
                  </p>
                ) : (
                  data.commitments.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between gap-2 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">
                            {c.title}
                          </span>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {c.client.name} · Committed by {c.committedBy} · Due{" "}
                          {formatDate(c.dueDate)}
                        </p>
                      </div>
                      <SelectField
                        aria-label={`Commitment status for ${c.title}`}
                        value={c.status}
                        onChange={(e) =>
                          updateCommitmentStatus(c.id, e.target.value)
                        }
                        className="h-7 w-32 text-[11px]"
                      >
                        <option value="OPEN">Open</option>
                        <option value="AT_RISK">At Risk</option>
                        <option value="FULFILLED">Fulfilled</option>
                      </SelectField>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="renewals">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Renewal Reminders</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.renewals.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No renewal reminders scheduled.
                  </p>
                ) : (
                  data.renewals.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between gap-2 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/clients/${r.client.id}`}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            {r.client.name}
                          </Link>
                          <span className="text-xs font-semibold tabular-nums">
                            {formatINR(r.estimatedValue)}
                          </span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Renewal Date: {formatDate(r.renewalDate)} · Owner:{" "}
                          {r.owner.name}
                          {r.notes ? ` · ${r.notes}` : ""}
                        </p>
                      </div>
                      <SelectField
                        aria-label={`Renewal status for ${r.client.name}`}
                        value={r.status}
                        onChange={(e) =>
                          updateRenewalStatus(r.id, e.target.value)
                        }
                        className="h-7 w-36 text-[11px]"
                      >
                        <option value="UPCOMING">Upcoming</option>
                        <option value="IN_DISCUSSION">In Discussion</option>
                        <option value="AT_RISK">At Risk</option>
                        <option value="RENEWED">Renewed</option>
                      </SelectField>
                    </div>
                  ))
                )}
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
                  {data.activities.map((act) => (
                    <li key={act.id} className="relative space-y-0.5">
                      <span
                        className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          {act.actorName} · {act.actorRole}
                          {act.client ? ` · ${act.client.name}` : ""}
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
      )}

      <Dialog
        open={Boolean(modalKind)}
        onOpenChange={(open) => !open && setModalKind(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalKind === "TICKET"
                ? "Create Support Ticket"
                : modalKind === "FOLLOWUP"
                  ? "Create Follow-up Task"
                  : modalKind === "COMMITMENT"
                    ? "Record Customer Commitment"
                    : "Add Renewal Reminder"}
            </DialogTitle>
            <DialogDescription>
              Saved directly to the client workspace and shared activity timeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="sup-client" className="text-xs font-medium">
                  Client
                </label>
                <SelectField
                  id="sup-client"
                  required
                  value={form.clientId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, clientId: e.target.value }))
                  }
                >
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1">
                <label htmlFor="sup-owner" className="text-xs font-medium">
                  Assigned Employee
                </label>
                <SelectField
                  id="sup-owner"
                  required
                  value={form.assigneeId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, assigneeId: e.target.value }))
                  }
                >
                  {data.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            {modalKind !== "RENEWAL" ? (
              <div className="space-y-1">
                <label htmlFor="sup-title" className="text-xs font-medium">
                  Title
                </label>
                <Input
                  id="sup-title"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Summary..."
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label htmlFor="sup-val" className="text-xs font-medium">
                  Estimated Renewal Value (INR)
                </label>
                <Input
                  id="sup-val"
                  type="number"
                  required
                  value={form.estimatedValue}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, estimatedValue: e.target.value }))
                  }
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {(modalKind === "TICKET" || modalKind === "FOLLOWUP") && (
                <div className="space-y-1">
                  <label htmlFor="sup-prio" className="text-xs font-medium">
                    Priority
                  </label>
                  <SelectField
                    id="sup-prio"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: e.target.value }))
                    }
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </SelectField>
                </div>
              )}
              {modalKind === "COMMITMENT" && (
                <div className="space-y-1">
                  <label htmlFor="sup-by" className="text-xs font-medium">
                    Committed By
                  </label>
                  <Input
                    id="sup-by"
                    required
                    value={form.committedBy}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, committedBy: e.target.value }))
                    }
                  />
                </div>
              )}
              <div className="space-y-1">
                <label htmlFor="sup-date" className="text-xs font-medium">
                  {modalKind === "RENEWAL" ? "Renewal Date" : "Deadline"}
                </label>
                <Input
                  id="sup-date"
                  type="date"
                  required
                  value={form.dueDate}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dueDate: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="sup-desc" className="text-xs font-medium">
                Details / Notes
              </label>
              <Textarea
                id="sup-desc"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalKind(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
