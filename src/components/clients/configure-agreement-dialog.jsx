import React, { useEffect, useState } from "react";
import { Plus, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, SelectField, Textarea } from "@/components/ui/input";
import { useApp } from "@/components/providers/app-context";
import { formatINR } from "@/lib/format";

export function ConfigureAgreementDialog({
  open,
  onOpenChange,
  clientId,
  clientName,
  dealId,
  defaultValue = 200000,
  defaultCost = 140000,
  employees,
  onCreated,
}) {
  const { role, actorName, notify, triggerRefresh } = useApp();
  const [submitting, setSubmitting] = useState(false);

  const defaultEmp = employees[1]?.id ?? employees[0]?.id ?? "";
  const in14Days = new Date(Date.now() + 14 * 86400000)
    .toISOString()
    .slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 86400000)
    .toISOString()
    .slice(0, 10);

  const [title, setTitle] = useState(`${clientName} Delivery Agreement`);
  const [contractValue, setContractValue] = useState(String(defaultValue));
  const [estimatedDeliveryCost, setEstimatedDeliveryCost] = useState(
    String(defaultCost)
  );
  const [termsSummary, setTermsSummary] = useState(
    "₹80,000 upon agreement activation; ₹1,20,000 after customer acceptance of delivery."
  );

  const [milestones, setMilestones] = useState([
    {
      title: "Environment Setup & Catalog Migration",
      description: "Provision tenant environment and migrate initial master data.",
      responsibleEmployeeId: defaultEmp,
      dueDate: in14Days,
      acceptanceCriteria: "All core records validated in staging.",
    },
    {
      title: "ERP Sync & Final Delivery Acceptance",
      description: "Complete integration and end-to-end production checkout verification.",
      responsibleEmployeeId: defaultEmp,
      dueDate: in30Days,
      acceptanceCriteria: "100% UAT pass and customer acceptance sign-off.",
    },
  ]);

  const [billingConditions, setBillingConditions] = useState([
    {
      title: "Activation Milestone (40%)",
      amount: String(Math.round(defaultValue * 0.4)),
      triggerType: "ON_ACTIVATION",
      milestoneIndex: "0",
    },
    {
      title: "Customer Delivery Acceptance (60%)",
      amount: String(defaultValue - Math.round(defaultValue * 0.4)),
      triggerType: "ON_MILESTONE_ACCEPTANCE",
      milestoneIndex: "1",
    },
  ]);

  useEffect(() => {
    if (open) {
      setTitle(`${clientName} Omnichannel Rollout`);
      setContractValue(String(defaultValue));
      setEstimatedDeliveryCost(String(defaultCost));
      const fallbackEmp =
        employees.find((e) => e.name.includes("Priya"))?.id ??
        employees[0]?.id ??
        "";
      setMilestones((prev) =>
        prev.map((m) => ({
          ...m,
          responsibleEmployeeId: m.responsibleEmployeeId || fallbackEmp,
        }))
      );
    }
  }, [open, clientName, defaultValue, defaultCost, employees]);

  const applyMeridianTemplate = () => {
    const deliveryEmp =
      employees.find((e) => e.name.includes("Priya"))?.id ??
      employees[0]?.id ??
      "";
    const solEmp =
      employees.find((e) => e.name.includes("Ananya"))?.id ?? deliveryEmp;
    setTitle("Omnichannel POS & ERP Rollout");
    setContractValue("200000");
    setEstimatedDeliveryCost("140000");
    setTermsSummary(
      "₹80,000 upon agreement activation; ₹1,20,000 after customer acceptance of delivery."
    );
    setMilestones([
      {
        title: "Environment Setup & Catalog Migration",
        description: "Provision POS tenants and migrate retail SKUs.",
        responsibleEmployeeId: solEmp,
        dueDate: in14Days,
        acceptanceCriteria: "All 14 store catalogs synced with zero errors.",
      },
      {
        title: "ERP Sync & Final Delivery Acceptance",
        description: "Multi-store GST tax-slab sync and ERP reconciliation.",
        responsibleEmployeeId: deliveryEmp,
        dueDate: in30Days,
        acceptanceCriteria: "Multi-store checkout passes 100% GST verification.",
      },
    ]);
    setBillingConditions([
      {
        title: "Activation Tranche (₹80,000)",
        amount: "80000",
        triggerType: "ON_ACTIVATION",
        milestoneIndex: "0",
      },
      {
        title: "Customer Delivery Acceptance (₹1,20,000)",
        amount: "120000",
        triggerType: "ON_MILESTONE_ACCEPTANCE",
        milestoneIndex: "1",
      },
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          dealId,
          title,
          contractValue: Number(contractValue),
          estimatedDeliveryCost: Number(estimatedDeliveryCost),
          termsSummary,
          milestones,
          billingConditions: billingConditions.map((b) => ({
            ...b,
            amount: Number(b.amount),
            milestoneIndex: Number(b.milestoneIndex),
          })),
          actorRole: role,
          actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Agreement creation failed");
      notify({
        type: "success",
        title: `Agreement ${data.agreement.code} activated`,
        description: "Milestones converted into actionable delivery tasks.",
      });
      onOpenChange(false);
      onCreated();
      triggerRefresh();
    } catch (err) {
      notify({
        type: "error",
        title: "Could not create agreement",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const totalScheduled = billingConditions.reduce(
    (s, b) => s + (Number(b.amount) || 0),
    0
  );
  const valNum = Number(contractValue) || 0;
  const costNum = Number(estimatedDeliveryCost) || 0;
  const marginPct =
    valNum > 0 ? (((valNum - costNum) / valNum) * 100).toFixed(1) : "0.0";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configure Client Agreement — {clientName}</DialogTitle>
          <DialogDescription>
            Define delivery milestones, acceptance criteria, owners, and billing
            conditions. Activating automatically creates tasks.
          </DialogDescription>
        </DialogHeader>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={applyMeridianTemplate}
          className="w-fit"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Apply Meridian ₹2,00,000 Template (₹80k + ₹1.2L)
        </Button>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-3">
              <label htmlFor="agr-title" className="text-xs font-medium">
                Agreement Title
              </label>
              <Input
                id="agr-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="agr-val" className="text-xs font-medium">
                Contract Value (INR)
              </label>
              <Input
                id="agr-val"
                type="number"
                required
                value={contractValue}
                onChange={(e) => setContractValue(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="agr-cost" className="text-xs font-medium">
                Delivery Cost (INR)
              </label>
              <Input
                id="agr-cost"
                type="number"
                required
                value={estimatedDeliveryCost}
                onChange={(e) => setEstimatedDeliveryCost(e.target.value)}
              />
            </div>
            <div className="flex flex-col justify-end rounded-md border bg-muted/50 px-3 py-1.5">
              <span className="text-[10px] text-muted-foreground">
                Expected Margin
              </span>
              <span className="text-xs font-semibold tabular-nums">
                {marginPct}%
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold">
                Delivery Milestones ({milestones.length})
              </h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setMilestones((prev) => [
                    ...prev,
                    {
                      title: `Milestone ${prev.length + 1}`,
                      description: "",
                      responsibleEmployeeId: defaultEmp,
                      dueDate: in30Days,
                      acceptanceCriteria: "Customer sign-off.",
                    },
                  ])
                }
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Milestone
              </Button>
            </div>
            <div className="space-y-2.5">
              {milestones.map((ms, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-md border bg-muted/20 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Milestone #{idx + 1}
                    </span>
                    {milestones.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove milestone ${idx + 1}`}
                        onClick={() =>
                          setMilestones((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      required
                      placeholder="Milestone title"
                      value={ms.title}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, title: e.target.value } : m
                          )
                        )
                      }
                    />
                    <SelectField
                      aria-label={`Owner for milestone ${idx + 1}`}
                      value={ms.responsibleEmployeeId}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((m, i) =>
                            i === idx
                              ? { ...m, responsibleEmployeeId: e.target.value }
                              : m
                          )
                        )
                      }
                    >
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </SelectField>
                    <Input
                      type="date"
                      required
                      value={ms.dueDate}
                      onChange={(e) =>
                        setMilestones((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, dueDate: e.target.value } : m
                          )
                        )
                      }
                    />
                  </div>
                  <Input
                    required
                    placeholder="Acceptance criteria"
                    value={ms.acceptanceCriteria}
                    onChange={(e) =>
                      setMilestones((prev) =>
                        prev.map((m, i) =>
                          i === idx
                            ? { ...m, acceptanceCriteria: e.target.value }
                            : m
                        )
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold">
                Billing Conditions (Scheduled: {formatINR(totalScheduled)})
              </h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setBillingConditions((prev) => [
                    ...prev,
                    {
                      title: `Tranche ${prev.length + 1}`,
                      amount: "0",
                      triggerType: "ON_MILESTONE_ACCEPTANCE",
                      milestoneIndex: String(Math.max(0, milestones.length - 1)),
                    },
                  ])
                }
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Condition
              </Button>
            </div>
            <div className="space-y-2">
              {billingConditions.map((bc, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-md border bg-muted/20 p-2.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-4">
                    <Input
                      required
                      placeholder="Condition title"
                      value={bc.title}
                      onChange={(e) =>
                        setBillingConditions((prev) =>
                          prev.map((b, i) =>
                            i === idx ? { ...b, title: e.target.value } : b
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      required
                      placeholder="Amount"
                      value={bc.amount}
                      onChange={(e) =>
                        setBillingConditions((prev) =>
                          prev.map((b, i) =>
                            i === idx ? { ...b, amount: e.target.value } : b
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <SelectField
                      aria-label={`Trigger type ${idx + 1}`}
                      value={bc.triggerType}
                      onChange={(e) =>
                        setBillingConditions((prev) =>
                          prev.map((b, i) =>
                            i === idx
                              ? { ...b, triggerType: e.target.value }
                              : b
                          )
                        )
                      }
                    >
                      <option value="ON_ACTIVATION">On Activation</option>
                      <option value="ON_MILESTONE_ACCEPTANCE">
                        On Milestone Acceptance
                      </option>
                    </SelectField>
                  </div>
                  <div className="flex items-center gap-1 sm:col-span-3">
                    {bc.triggerType === "ON_MILESTONE_ACCEPTANCE" ? (
                      <SelectField
                        aria-label={`Linked milestone ${idx + 1}`}
                        value={bc.milestoneIndex}
                        onChange={(e) =>
                          setBillingConditions((prev) =>
                            prev.map((b, i) =>
                              i === idx
                                ? { ...b, milestoneIndex: e.target.value }
                                : b
                            )
                          )
                        }
                      >
                        {milestones.map((ms, mIdx) => (
                          <option key={mIdx} value={String(mIdx)}>
                            M#{mIdx + 1}: {ms.title.slice(0, 18)}
                          </option>
                        ))}
                      </SelectField>
                    ) : (
                      <span className="px-2 text-[11px] text-muted-foreground">
                        Immediate
                      </span>
                    )}
                    {billingConditions.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove billing condition"
                        onClick={() =>
                          setBillingConditions((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="agr-terms" className="text-xs font-medium">
              Billing Terms Summary
            </label>
            <Textarea
              id="agr-terms"
              value={termsSummary}
              onChange={(e) => setTermsSummary(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Activating..." : "Activate Agreement & Create Tasks"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
