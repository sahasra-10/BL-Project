export const DEMO_ROLES = [
  {
    id: "Sales",
    label: "Sales",
    description: "Leads, pipeline deals, feasibility checks & agreements",
    defaultActor: "Aarav Mehta (Sales Lead)",
  },
  {
    id: "Delivery",
    label: "Delivery",
    description: "Milestones, tasks, handoffs & corrective submissions",
    defaultActor: "Priya Nair (Delivery Lead)",
  },
  {
    id: "Finance",
    label: "Finance",
    description: "Billing eligibility, invoicing, payments & risk",
    defaultActor: "Rohan Kulkarni (Finance Lead)",
  },
  {
    id: "Customer",
    label: "Customer",
    description: "Meridian Retail customer acceptance portal",
    defaultActor: "Meera Kapoor (Meridian Retail)",
  },
];

export const DEAL_STAGES = [
  "DISCOVERY",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
];

export function evaluateFeasibility({
  contractValue,
  estimatedDeliveryCost,
  requiredHours,
  availableCapacityHours,
}) {
  const expectedMarginPct =
    contractValue > 0
      ? Number(
          (((contractValue - estimatedDeliveryCost) / contractValue) * 100).toFixed(1)
        )
      : 0;

  const capacitySufficient =
    requiredHours > 0 && availableCapacityHours >= requiredHours;
  const economicsValid =
    contractValue > 0 &&
    estimatedDeliveryCost >= 0 &&
    estimatedDeliveryCost < contractValue;

  const passed = capacitySufficient && economicsValid;

  let failureReason = null;
  if (!economicsValid) {
    failureReason =
      "Contract value must exceed estimated delivery cost for a viable margin.";
  } else if (!capacitySufficient) {
    failureReason = `Insufficient delivery capacity (${availableCapacityHours}h available vs ${requiredHours}h required). Revise scope, timeline, or team capacity before approval.`;
  }

  return {
    expectedMarginPct,
    capacitySufficient,
    deliveryCapacityStatus: capacitySufficient ? "SUFFICIENT" : "INSUFFICIENT",
    feasibilityStatus: passed ? "APPROVED" : "REJECTED",
    passed,
    failureReason,
  };
}

export function evaluateBillingConditionEligibility(bc) {
  if (bc.invoice) {
    return {
      eligible: false,
      state: "INVOICED",
      reason: `Issued as ${bc.invoice.invoiceNumber}`,
    };
  }

  if (bc.triggerType === "ON_ACTIVATION") {
    if (bc.agreement.status === "ACTIVE" || bc.agreement.status === "COMPLETED") {
      return {
        eligible: true,
        state: "ELIGIBLE",
        reason: "Agreement is active",
      };
    }
    return {
      eligible: false,
      state: "BLOCKED",
      reason: "Agreement must be activated before invoicing",
    };
  }

  if (!bc.milestone) {
    return {
      eligible: false,
      state: "BLOCKED",
      reason: "No linked delivery milestone configured",
    };
  }

  if (bc.milestone.status === "ACCEPTED") {
    return {
      eligible: true,
      state: "ELIGIBLE",
      reason: `Milestone "${bc.milestone.title}" accepted by customer`,
    };
  }

  if (bc.milestone.status === "REJECTED") {
    return {
      eligible: false,
      state: "BLOCKED",
      reason: `Blocked: Customer rejected "${bc.milestone.title}"`,
    };
  }

  if (bc.milestone.status === "SUBMITTED") {
    return {
      eligible: false,
      state: "BLOCKED",
      reason: `Blocked: Customer acceptance pending for "${bc.milestone.title}"`,
    };
  }

  return {
    eligible: false,
    state: "BLOCKED",
    reason: `Blocked: "${bc.milestone.title}" is ${bc.milestone.status.toLowerCase().replace("_", " ")}`,
  };
}

export function computeRevenueAtRisk(billingConditions, now = new Date()) {
  const seenConditionIds = new Set();
  const items = [];
  let totalAtRisk = 0;

  for (const bc of billingConditions) {
    if (seenConditionIds.has(bc.id)) continue;
    if (bc.invoice !== null) continue;
    if (!bc.milestone) continue;
    if (bc.milestone.status === "ACCEPTED") continue;

    const due = new Date(bc.milestone.dueDate);
    const isRejected = bc.milestone.status === "REJECTED";
    const isOverdue = !Number.isNaN(due.getTime()) && due.getTime() < now.getTime();

    if (!isRejected && !isOverdue) continue;

    const riskReasons = [];
    if (isRejected) riskReasons.push("Rejected by customer");
    if (isOverdue) riskReasons.push("Delivery overdue");

    seenConditionIds.add(bc.id);
    totalAtRisk += bc.amount;

    items.push({
      billingConditionId: bc.id,
      billingTitle: bc.title,
      amount: bc.amount,
      clientId: bc.agreement.client.id,
      clientName: bc.agreement.client.name,
      agreementId: bc.agreement.id,
      agreementCode: bc.agreement.code,
      milestoneId: bc.milestone.id,
      milestoneTitle: bc.milestone.title,
      milestoneStatus: bc.milestone.status,
      riskReasons,
    });
  }

  return { totalAtRisk, items };
}
