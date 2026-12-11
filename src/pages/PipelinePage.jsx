import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { DEAL_STAGES, evaluateFeasibility } from "@/lib/domain";
import { cn, formatDate, formatINR } from "@/lib/format";

export default function PipelinePage() {
  const { role, actorName, notify, refreshTick, triggerRefresh } = useApp();
  const [leads, setLeads] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("kanban");

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [leadForm, setLeadForm] = useState({
    companyName: "",
    contactName: "",
    contactEmail: "",
    industry: "Omnichannel Retail",
    source: "Partner Referral",
    estimatedValue: "200000",
    notes: "",
  });

  const [convertLead, setConvertLead] = useState(null);
  const [convertForm, setConvertForm] = useState({
    title: "",
    contractValue: "200000",
    estimatedDeliveryCost: "140000",
    requiredHours: "200",
    availableCapacityHours: "160",
  });

  const [newDealOpen, setNewDealOpen] = useState(false);
  const [newDealForm, setNewDealForm] = useState({
    title: "",
    companyName: "",
    contactName: "",
    contactEmail: "",
    contractValue: "200000",
    estimatedDeliveryCost: "140000",
    requiredHours: "140",
    availableCapacityHours: "160",
  });

  const [feasibilityDeal, setFeasibilityDeal] = useState(null);
  const [feasibilityForm, setFeasibilityForm] = useState({
    contractValue: "200000",
    estimatedDeliveryCost: "140000",
    requiredHours: "140",
    availableCapacityHours: "160",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [leadsRes, dealsRes] = await Promise.all([
        fetch("/api/leads", { cache: "no-store" }),
        fetch("/api/deals", { cache: "no-store" }),
      ]);
      const leadsData = await leadsRes.json();
      const dealsData = await dealsRes.json();
      setLeads(leadsData.leads ?? []);
      setDeals(dealsData.deals ?? []);
    } catch {
      notify({ type: "error", title: "Failed to load pipeline" });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTick]);

  const openCreateLead = () => {
    setEditingLead(null);
    setLeadForm({
      companyName: "",
      contactName: "",
      contactEmail: "",
      industry: "Omnichannel Retail",
      source: "Partner Referral",
      estimatedValue: "200000",
      notes: "",
    });
    setLeadModalOpen(true);
  };

  const openEditLead = (lead) => {
    setEditingLead(lead);
    setLeadForm({
      companyName: lead.companyName,
      contactName: lead.contactName,
      contactEmail: lead.contactEmail,
      industry: lead.industry,
      source: lead.source,
      estimatedValue: String(lead.estimatedValue),
      notes: lead.notes ?? "",
    });
    setLeadModalOpen(true);
  };

  const prefillMeridianLead = () => {
    setLeadForm({
      companyName: "Meridian Retail",
      contactName: "Meera Kapoor",
      contactEmail: "meera.kapoor@meridianretail.in",
      industry: "Omnichannel Retail",
      source: "Partner Referral",
      estimatedValue: "200000",
      notes: "POS & ERP rollout across 14 retail stores.",
    });
  };

  const saveLead = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingLead ? `/api/leads/${editingLead.id}` : "/api/leads";
      const method = editingLead ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...leadForm,
          estimatedValue: Number(leadForm.estimatedValue),
          actorRole: role,
          actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save lead");
      notify({
        type: "success",
        title: editingLead ? "Lead updated" : "Lead created",
        description: data.lead.companyName,
      });
      setLeadModalOpen(false);
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Lead action failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateLeadStatus = async (leadId, status) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, actorRole: role, actorName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      notify({ type: "success", title: `Lead marked ${status}` });
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const openConvertDialog = (lead) => {
    setConvertLead(lead);
    setConvertForm({
      title: `${lead.companyName} Implementation`,
      contractValue: String(lead.estimatedValue),
      estimatedDeliveryCost: String(Math.round(lead.estimatedValue * 0.7)),
      requiredHours: "200",
      availableCapacityHours: "160",
    });
  };

  const submitConvertLead = async (e) => {
    e.preventDefault();
    if (!convertLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/leads/${convertLead.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: convertForm.title,
          contractValue: Number(convertForm.contractValue),
          estimatedDeliveryCost: Number(convertForm.estimatedDeliveryCost),
          requiredHours: Number(convertForm.requiredHours),
          availableCapacityHours: Number(convertForm.availableCapacityHours),
          actorRole: role,
          actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Conversion failed");
      notify({
        type: "success",
        title: "Lead converted into Deal",
        description: `${data.deal.title} added to Discovery.`,
      });
      setConvertLead(null);
      setActiveTab("kanban");
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Conversion blocked",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const createNewDeal = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newDealForm,
          contractValue: Number(newDealForm.contractValue),
          estimatedDeliveryCost: Number(newDealForm.estimatedDeliveryCost),
          requiredHours: Number(newDealForm.requiredHours),
          availableCapacityHours: Number(newDealForm.availableCapacityHours),
          actorRole: role,
          actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create deal");
      notify({
        type: "success",
        title: "Deal created in Discovery",
        description: data.deal.title,
      });
      setNewDealOpen(false);
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Deal creation failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openFeasibilityModal = (deal) => {
    setFeasibilityDeal(deal);
    setFeasibilityForm({
      contractValue: String(deal.contractValue),
      estimatedDeliveryCost: String(deal.estimatedDeliveryCost),
      requiredHours: String(deal.requiredHours),
      availableCapacityHours: String(deal.availableCapacityHours),
      notes: deal.feasibilityNotes ?? "",
    });
  };

  const submitFeasibility = async (e) => {
    e.preventDefault();
    if (!feasibilityDeal) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/deals/${feasibilityDeal.id}/feasibility`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contractValue: Number(feasibilityForm.contractValue),
            estimatedDeliveryCost: Number(feasibilityForm.estimatedDeliveryCost),
            requiredHours: Number(feasibilityForm.requiredHours),
            availableCapacityHours: Number(
              feasibilityForm.availableCapacityHours
            ),
            notes: feasibilityForm.notes,
            actorRole: role,
            actorName,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Feasibility check failed");

      if (data.evaluation.passed) {
        notify({
          type: "success",
          title: "Feasibility Approved",
          description: `${data.deal.companyName} passed at ${data.evaluation.expectedMarginPct}% margin. Ready to mark Won.`,
        });
      } else {
        notify({
          type: "error",
          title: "Feasibility Rejected — Infeasible",
          description: data.evaluation.failureReason,
        });
      }

      setFeasibilityDeal(data.deal);
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Check error",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const moveDealStage = async (deal, nextStage) => {
    try {
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage, actorRole: role, actorName }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify({
          type: "error",
          title: nextStage === "WON" ? "Deal Approval Blocked" : "Stage Move Failed",
          description: data.error,
        });
        if (data.code === "FEASIBILITY_BLOCKED") {
          openFeasibilityModal(deal);
        }
        return;
      }

      notify({
        type: "success",
        title:
          nextStage === "WON"
            ? `Deal Won — Client created for ${deal.companyName}`
            : `Deal moved to ${nextStage}`,
        description:
          nextStage === "WON"
            ? "Navigate to Clients to configure agreement & delivery milestones."
            : undefined,
      });
      await loadAll();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const liveEval = evaluateFeasibility({
    contractValue: Number(feasibilityForm.contractValue) || 0,
    estimatedDeliveryCost: Number(feasibilityForm.estimatedDeliveryCost) || 0,
    requiredHours: Number(feasibilityForm.requiredHours) || 0,
    availableCapacityHours: Number(feasibilityForm.availableCapacityHours) || 0,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Leads &amp; Deals Pipeline
          </h1>
          <p className="text-xs text-muted-foreground">
            Qualify leads, convert to deals, and enforce delivery feasibility before marking deals Won.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openCreateLead}>
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            New Lead
          </Button>
          <Button size="sm" onClick={() => setNewDealOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Deal
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="kanban">Deals Kanban ({deals.length})</TabsTrigger>
          <TabsTrigger value="leads">Leads Directory ({leads.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="kanban" className="space-y-4">
          {!loading && deals.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Deal Economics: Contract Value vs Delivery Cost</CardTitle>
              </CardHeader>
              <CardContent className="h-52 pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deals.map((d) => ({
                      name: d.companyName,
                      value: d.contractValue,
                      cost: d.estimatedDeliveryCost,
                    }))}
                    margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="name"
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
                      dataKey="value"
                      name="Contract Value"
                      fill="#047857"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="cost"
                      name="Est. Delivery Cost"
                      fill="#d6d3cd"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
          {loading ? (
            <div className="grid gap-3 md:grid-cols-5">
              {DEAL_STAGES.map((s) => (
                <div key={s} className="h-64 animate-pulse rounded-lg border bg-card" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {DEAL_STAGES.map((stage) => {
                const stageDeals = deals.filter((d) => d.stage === stage);
                const stageSum = stageDeals.reduce(
                  (s, d) => s + d.contractValue,
                  0
                );
                return (
                  <div
                    key={stage}
                    className="flex flex-col rounded-lg border bg-muted/30 p-2.5"
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={stage} />
                        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                          {stageDeals.length}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                        {formatINR(stageSum)}
                      </span>
                    </div>

                    <div className="flex-1 space-y-2.5">
                      {stageDeals.length === 0 ? (
                        <div className="rounded-md border border-dashed py-6 text-center text-[11px] text-muted-foreground">
                          No deals
                        </div>
                      ) : (
                        stageDeals.map((deal) => (
                          <Card key={deal.id} className="shadow-none">
                            <CardContent className="space-y-2.5 p-3">
                              <div className="space-y-1">
                                <div className="flex items-start justify-between gap-1.5">
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    {deal.companyName}
                                  </span>
                                  <StatusBadge status={deal.feasibilityStatus} />
                                </div>
                                <p className="text-xs font-semibold leading-snug text-foreground">
                                  {deal.title}
                                </p>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 rounded-md bg-muted/50 p-2 text-[11px]">
                                <div>
                                  <span className="text-muted-foreground">Value</span>
                                  <p className="font-semibold tabular-nums">
                                    {formatINR(deal.contractValue)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Margin</span>
                                  <p className="font-semibold tabular-nums">
                                    {deal.expectedMarginPct}%
                                  </p>
                                </div>
                                <div className="col-span-2 flex items-center justify-between border-t pt-1">
                                  <span className="text-muted-foreground">Capacity</span>
                                  <span
                                    className={cn(
                                      "font-medium tabular-nums",
                                      deal.requiredHours > deal.availableCapacityHours
                                        ? "text-rose-600 dark:text-rose-400"
                                        : "text-emerald-700 dark:text-emerald-300"
                                    )}
                                  >
                                    {deal.requiredHours}h / {deal.availableCapacityHours}h
                                  </span>
                                </div>
                              </div>

                              {deal.feasibilityStatus === "REJECTED" &&
                                deal.rejectionReason && (
                                  <p className="rounded border border-rose-500/30 bg-rose-500/10 p-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                                    {deal.rejectionReason}
                                  </p>
                                )}

                              {deal.stage !== "WON" && deal.stage !== "LOST" && (
                                <div className="space-y-1.5 pt-0.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full justify-start"
                                    onClick={() => openFeasibilityModal(deal)}
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                    {deal.feasibilityStatus === "REJECTED"
                                      ? "Revise & Re-check"
                                      : "Feasibility Check"}
                                  </Button>

                                  <div className="flex items-center gap-1.5">
                                    <SelectField
                                      aria-label={`Move ${deal.title} stage`}
                                      value={deal.stage}
                                      onChange={(e) =>
                                        moveDealStage(deal, e.target.value)
                                      }
                                      className="h-7 text-[11px]"
                                    >
                                      {DEAL_STAGES.map((st) => (
                                        <option key={st} value={st}>
                                          {st.charAt(0) + st.slice(1).toLowerCase()}
                                        </option>
                                      ))}
                                    </SelectField>
                                    <Button
                                      size="sm"
                                      variant={
                                        deal.feasibilityStatus === "APPROVED"
                                          ? "default"
                                          : "secondary"
                                      }
                                      onClick={() => moveDealStage(deal, "WON")}
                                      className="shrink-0"
                                    >
                                      Mark Won
                                    </Button>
                                  </div>
                                </div>
                              )}

                              {deal.stage === "WON" && deal.client && (
                                <div className="pt-0.5">
                                  {deal.agreement ? (
                                    <Button variant="outline" size="sm" asChild className="w-full">
                                      <Link to={`/clients/${deal.client.id}`}>
                                        Workspace ({deal.agreement.code})
                                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                      </Link>
                                    </Button>
                                  ) : (
                                    <Button size="sm" asChild className="w-full">
                                      <Link to={`/clients/${deal.client.id}?configure=1`}>
                                        Configure Agreement
                                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                      </Link>
                                    </Button>
                                  )}
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="leads">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Leads Directory</CardTitle>
            </CardHeader>
            <CardContent>
              {leads.length === 0 ? (
                <div className="rounded-md border border-dashed py-10 text-center">
                  <p className="text-xs font-medium text-foreground">
                    No leads in workspace
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Create a new lead to begin Step 1 of the lifecycle journey.
                  </p>
                  <Button size="sm" onClick={openCreateLead} className="mt-3">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Create Lead
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="pb-2.5 font-medium">Company</th>
                        <th className="pb-2.5 font-medium">Primary Contact</th>
                        <th className="pb-2.5 font-medium">Industry</th>
                        <th className="pb-2.5 font-medium">Est. Value</th>
                        <th className="pb-2.5 font-medium">Status</th>
                        <th className="pb-2.5 font-medium">Created</th>
                        <th className="pb-2.5 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {leads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-muted/40">
                          <td className="py-3 font-semibold text-foreground">
                            {lead.companyName}
                            {lead.notes && (
                              <p className="mt-0.5 max-w-xs truncate font-normal text-[11px] text-muted-foreground">
                                {lead.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-3">
                            <p className="font-medium">{lead.contactName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {lead.contactEmail}
                            </p>
                          </td>
                          <td className="py-3 text-muted-foreground">
                            {lead.industry}
                          </td>
                          <td className="py-3 font-medium tabular-nums">
                            {formatINR(lead.estimatedValue)}
                          </td>
                          <td className="py-3">
                            <StatusBadge status={lead.status} />
                          </td>
                          <td className="py-3 tabular-nums text-muted-foreground">
                            {formatDate(lead.createdAt)}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {lead.status !== "CONVERTED" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditLead(lead)}
                                >
                                  Edit
                                </Button>
                              )}
                              {(lead.status === "NEW" ||
                                lead.status === "CONTACTED") && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      updateLeadStatus(lead.id, "QUALIFIED")
                                    }
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Qualify
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      updateLeadStatus(lead.id, "DISQUALIFIED")
                                    }
                                  >
                                    Disqualify
                                  </Button>
                                </>
                              )}
                              {lead.status === "QUALIFIED" && (
                                <Button
                                  size="sm"
                                  onClick={() => openConvertDialog(lead)}
                                >
                                  Convert to Deal
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                </Button>
                              )}
                              {lead.status === "CONVERTED" && lead.deal && (
                                <span className="text-[11px] font-medium text-muted-foreground">
                                  Deal: {lead.deal.stage}
                                </span>
                              )}
                            </div>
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
      </Tabs>

      {/* Lead Create / Edit Dialog */}
      <Dialog open={leadModalOpen} onOpenChange={setLeadModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingLead ? "Edit Lead" : "Create New Lead"}</DialogTitle>
            <DialogDescription>
              Capture prospect details and estimated contract value before qualification.
            </DialogDescription>
          </DialogHeader>

          {!editingLead && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={prefillMeridianLead}
              className="w-fit"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Prefill Meridian Retail Demo Lead
            </Button>
          )}

          <form onSubmit={saveLead} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="lead-company" className="text-xs font-medium">
                  Company Name
                </label>
                <Input
                  id="lead-company"
                  required
                  value={leadForm.companyName}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, companyName: e.target.value }))
                  }
                  placeholder="Meridian Retail"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="lead-value" className="text-xs font-medium">
                  Estimated Value (INR)
                </label>
                <Input
                  id="lead-value"
                  type="number"
                  required
                  min={1}
                  value={leadForm.estimatedValue}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, estimatedValue: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="lead-contact" className="text-xs font-medium">
                  Contact Name
                </label>
                <Input
                  id="lead-contact"
                  required
                  value={leadForm.contactName}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, contactName: e.target.value }))
                  }
                  placeholder="Meera Kapoor"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="lead-email" className="text-xs font-medium">
                  Contact Email
                </label>
                <Input
                  id="lead-email"
                  type="email"
                  required
                  value={leadForm.contactEmail}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, contactEmail: e.target.value }))
                  }
                  placeholder="meera.kapoor@meridianretail.in"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="lead-industry" className="text-xs font-medium">
                  Industry
                </label>
                <Input
                  id="lead-industry"
                  value={leadForm.industry}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, industry: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="lead-source" className="text-xs font-medium">
                  Source
                </label>
                <Input
                  id="lead-source"
                  value={leadForm.source}
                  onChange={(e) =>
                    setLeadForm((f) => ({ ...f, source: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="lead-notes" className="text-xs font-medium">
                Qualification Notes
              </label>
              <Textarea
                id="lead-notes"
                value={leadForm.notes}
                onChange={(e) =>
                  setLeadForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder="Scope summary and timeline..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeadModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : editingLead ? "Save Changes" : "Create Lead"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Convert Qualified Lead to Deal */}
      <Dialog
        open={Boolean(convertLead)}
        onOpenChange={(open) => !open && setConvertLead(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert {convertLead?.companyName} to Deal</DialogTitle>
            <DialogDescription>
              Set initial commercial and delivery capacity assumptions for the pipeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitConvertLead} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="conv-title" className="text-xs font-medium">
                Deal Title
              </label>
              <Input
                id="conv-title"
                required
                value={convertForm.title}
                onChange={(e) =>
                  setConvertForm((f) => ({ ...f, title: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="conv-val" className="text-xs font-medium">
                  Contract Value (INR)
                </label>
                <Input
                  id="conv-val"
                  type="number"
                  required
                  value={convertForm.contractValue}
                  onChange={(e) =>
                    setConvertForm((f) => ({ ...f, contractValue: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="conv-cost" className="text-xs font-medium">
                  Est. Delivery Cost (INR)
                </label>
                <Input
                  id="conv-cost"
                  type="number"
                  required
                  value={convertForm.estimatedDeliveryCost}
                  onChange={(e) =>
                    setConvertForm((f) => ({
                      ...f,
                      estimatedDeliveryCost: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="conv-req" className="text-xs font-medium">
                  Required Delivery Hours
                </label>
                <Input
                  id="conv-req"
                  type="number"
                  required
                  value={convertForm.requiredHours}
                  onChange={(e) =>
                    setConvertForm((f) => ({ ...f, requiredHours: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="conv-avail" className="text-xs font-medium">
                  Available Capacity Hours
                </label>
                <Input
                  id="conv-avail"
                  type="number"
                  required
                  value={convertForm.availableCapacityHours}
                  onChange={(e) =>
                    setConvertForm((f) => ({
                      ...f,
                      availableCapacityHours: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConvertLead(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Converting..." : "Create Deal in Discovery"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Deal Dialog */}
      <Dialog open={newDealOpen} onOpenChange={setNewDealOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Deal</DialogTitle>
            <DialogDescription>
              Add a deal directly into the Discovery stage.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createNewDeal} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="nd-title" className="text-xs font-medium">
                  Deal Title
                </label>
                <Input
                  id="nd-title"
                  required
                  value={newDealForm.title}
                  onChange={(e) =>
                    setNewDealForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Meridian Retail Implementation"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nd-company" className="text-xs font-medium">
                  Company Name
                </label>
                <Input
                  id="nd-company"
                  required
                  value={newDealForm.companyName}
                  onChange={(e) =>
                    setNewDealForm((f) => ({ ...f, companyName: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nd-contact" className="text-xs font-medium">
                  Contact Name
                </label>
                <Input
                  id="nd-contact"
                  required
                  value={newDealForm.contactName}
                  onChange={(e) =>
                    setNewDealForm((f) => ({ ...f, contactName: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nd-email" className="text-xs font-medium">
                  Contact Email
                </label>
                <Input
                  id="nd-email"
                  type="email"
                  required
                  value={newDealForm.contactEmail}
                  onChange={(e) =>
                    setNewDealForm((f) => ({ ...f, contactEmail: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nd-val" className="text-xs font-medium">
                  Contract Value (INR)
                </label>
                <Input
                  id="nd-val"
                  type="number"
                  required
                  value={newDealForm.contractValue}
                  onChange={(e) =>
                    setNewDealForm((f) => ({ ...f, contractValue: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nd-cost" className="text-xs font-medium">
                  Est. Delivery Cost (INR)
                </label>
                <Input
                  id="nd-cost"
                  type="number"
                  required
                  value={newDealForm.estimatedDeliveryCost}
                  onChange={(e) =>
                    setNewDealForm((f) => ({
                      ...f,
                      estimatedDeliveryCost: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewDealOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create Deal"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Feasibility Check & Deal Revision Modal */}
      <Dialog
        open={Boolean(feasibilityDeal)}
        onOpenChange={(open) => !open && setFeasibilityDeal(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Feasibility Gate — {feasibilityDeal?.companyName}
            </DialogTitle>
            <DialogDescription>
              Deals cannot be marked Won unless delivery capacity is sufficient and economics are verified.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitFeasibility} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="feas-val" className="text-xs font-medium">
                  Contract Value (INR)
                </label>
                <Input
                  id="feas-val"
                  type="number"
                  required
                  value={feasibilityForm.contractValue}
                  onChange={(e) =>
                    setFeasibilityForm((f) => ({
                      ...f,
                      contractValue: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="feas-cost" className="text-xs font-medium">
                  Estimated Delivery Cost (INR)
                </label>
                <Input
                  id="feas-cost"
                  type="number"
                  required
                  value={feasibilityForm.estimatedDeliveryCost}
                  onChange={(e) =>
                    setFeasibilityForm((f) => ({
                      ...f,
                      estimatedDeliveryCost: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="feas-req" className="text-xs font-medium">
                  Required Delivery Hours
                </label>
                <Input
                  id="feas-req"
                  type="number"
                  required
                  value={feasibilityForm.requiredHours}
                  onChange={(e) =>
                    setFeasibilityForm((f) => ({
                      ...f,
                      requiredHours: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="feas-avail" className="text-xs font-medium">
                  Available Team Capacity (Hours)
                </label>
                <Input
                  id="feas-avail"
                  type="number"
                  required
                  value={feasibilityForm.availableCapacityHours}
                  onChange={(e) =>
                    setFeasibilityForm((f) => ({
                      ...f,
                      availableCapacityHours: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div
              className={cn(
                "rounded-md border p-3 text-xs",
                liveEval.passed
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-rose-500/30 bg-rose-500/10"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  {liveEval.passed ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="h-4 w-4 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {liveEval.passed
                      ? "Feasible — Ready for Approval"
                      : "Infeasible — Approval Blocked"}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums">
                  Margin: {liveEval.expectedMarginPct}%
                </span>
              </div>
              {liveEval.failureReason && (
                <p className="mt-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                  {liveEval.failureReason}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="feas-notes" className="text-xs font-medium">
                Feasibility / Scope Revision Notes
              </label>
              <Textarea
                id="feas-notes"
                value={feasibilityForm.notes}
                onChange={(e) =>
                  setFeasibilityForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder="Document scope adjustments or delivery capacity confirmation..."
              />
            </div>

            {feasibilityDeal && feasibilityDeal.feasibilityChecks.length > 0 && (
              <div className="space-y-1.5 border-t pt-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Previous Feasibility Checks ({feasibilityDeal.feasibilityChecks.length})
                </p>
                <div className="max-h-28 space-y-1.5 overflow-y-auto">
                  {feasibilityDeal.feasibilityChecks.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex items-center justify-between rounded border bg-muted/40 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate pr-2">
                        {chk.passed ? "Approved" : "Rejected"} · {chk.requiredHours}h/{chk.availableCapacityHours}h · {chk.expectedMarginPct}% margin
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatDate(chk.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setFeasibilityForm({
                    contractValue: "200000",
                    estimatedDeliveryCost: "140000",
                    requiredHours: "140",
                    availableCapacityHours: "160",
                    notes:
                      "Revised scope to 140h (30% margin) within 160h delivery capacity.",
                  })
                }
              >
                Apply Meridian Approved Values
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFeasibilityDeal(null)}
                >
                  Close
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Evaluating..." : "Run & Save Check"}
                </Button>
                {feasibilityDeal &&
                  feasibilityDeal.feasibilityStatus === "APPROVED" &&
                  feasibilityDeal.stage !== "WON" && (
                    <Button
                      type="button"
                      variant="default"
                      onClick={async () => {
                        const target = feasibilityDeal;
                        setFeasibilityDeal(null);
                        await moveDealStage(target, "WON");
                      }}
                    >
                      Approve &amp; Mark Won
                    </Button>
                  )}
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
