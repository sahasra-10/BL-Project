import { prisma } from "./prisma.js";

export async function resetDemoDatabase(mode = "default") {
  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.billingCondition.deleteMany();
  await prisma.ownershipHandoff.deleteMany();
  await prisma.task.deleteMany();
  await prisma.deliveryMilestone.deleteMany();
  await prisma.renewalReminder.deleteMany();
  await prisma.commitment.deleteMany();
  await prisma.supportTicket.deleteMany();
  await prisma.agreement.deleteMany();
  await prisma.feasibilityCheck.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.client.deleteMany();
  await prisma.employee.deleteMany();

  const now = new Date();
  const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  const empSales = await prisma.employee.create({
    data: {
      id: "emp-sales",
      name: "Aarav Mehta",
      email: "aarav@clientos.io",
      role: "SALES",
      title: "Account Executive",
      weeklyCapacityHours: 40,
      allocatedHours: 24,
      avatarInitials: "AM",
    },
  });

  const empDelivery = await prisma.employee.create({
    data: {
      id: "emp-delivery",
      name: "Priya Nair",
      email: "priya@clientos.io",
      role: "DELIVERY",
      title: "Delivery Lead",
      weeklyCapacityHours: 40,
      allocatedHours: 30,
      avatarInitials: "PN",
    },
  });

  const empSolutions = await prisma.employee.create({
    data: {
      id: "emp-solutions",
      name: "Ananya Sharma",
      email: "ananya@clientos.io",
      role: "DELIVERY",
      title: "Solutions Architect",
      weeklyCapacityHours: 40,
      allocatedHours: 22,
      avatarInitials: "AS",
    },
  });

  const empFinance = await prisma.employee.create({
    data: {
      id: "emp-finance",
      name: "Rohan Kulkarni",
      email: "rohan@clientos.io",
      role: "FINANCE",
      title: "Finance Controller",
      weeklyCapacityHours: 40,
      allocatedHours: 16,
      avatarInitials: "RK",
    },
  });

  if (mode === "clean") {
    await prisma.activityLog.create({
      data: {
        actorRole: "System",
        actorName: "ClientOS",
        actionType: "WORKSPACE_RESET",
        title: "Workspace reset for Step 1–14 walkthrough",
        detail:
          "Clean workspace ready. Start by creating and qualifying the Meridian Retail lead.",
      },
    });
    return { mode, seeded: true };
  }

  const meridianLead = await prisma.lead.create({
    data: {
      companyName: "Meridian Retail",
      contactName: "Meera Kapoor",
      contactEmail: "meera.kapoor@meridianretail.in",
      industry: "Omnichannel Retail",
      source: "Partner Referral",
      status: "CONVERTED",
      estimatedValue: 200000,
      notes: "POS + ERP inventory unification across 14 retail outlets.",
      ownerId: empSales.id,
      createdAt: daysAgo(18),
    },
  });

  await prisma.lead.create({
    data: {
      companyName: "Kaveri Manufacturing",
      contactName: "Vikram Rao",
      contactEmail: "vikram@kaverimfg.in",
      industry: "Industrial Supply Chain",
      source: "Inbound Demo",
      status: "QUALIFIED",
      estimatedValue: 350000,
      notes: "Qualified for Q1 vendor portal rollout. Ready to convert to deal.",
      ownerId: empSales.id,
      createdAt: daysAgo(4),
    },
  });

  await prisma.lead.create({
    data: {
      companyName: "Northstar Logistics",
      contactName: "Siddharth Bose",
      contactEmail: "sbose@northstarlogistics.in",
      industry: "Freight & Cold Chain",
      source: "Outbound",
      status: "NEW",
      estimatedValue: 180000,
      notes: "Requested fleet billing workflow discovery call.",
      ownerId: empSales.id,
      createdAt: daysAgo(2),
    },
  });

  await prisma.lead.create({
    data: {
      companyName: "Aether Diagnostics",
      contactName: "Dr. Kavita Iyer",
      contactEmail: "kavita@aetherlabs.in",
      industry: "Healthcare Diagnostics",
      source: "Referral",
      status: "CONTACTED",
      estimatedValue: 240000,
      notes: "Evaluating multi-clinic SLA tracking.",
      ownerId: empSales.id,
      createdAt: daysAgo(3),
    },
  });

  const meridianClient = await prisma.client.create({
    data: {
      id: "client-meridian",
      name: "Meridian Retail",
      industry: "Omnichannel Retail",
      primaryContactName: "Meera Kapoor",
      primaryContactEmail: "meera.kapoor@meridianretail.in",
      status: "AT_RISK",
      accountOwnerId: empSales.id,
      createdAt: daysAgo(14),
    },
  });

  const crestlineClient = await prisma.client.create({
    data: {
      id: "client-crestline",
      name: "Crestline Foods",
      industry: "CPG & Distribution",
      primaryContactName: "Nikhil Verma",
      primaryContactEmail: "nikhil@crestlinefoods.in",
      status: "ACTIVE",
      accountOwnerId: empSales.id,
      createdAt: daysAgo(25),
    },
  });

  const meridianDeal = await prisma.deal.create({
    data: {
      title: "Meridian Retail Omnichannel Implementation",
      companyName: "Meridian Retail",
      contactName: "Meera Kapoor",
      contactEmail: "meera.kapoor@meridianretail.in",
      stage: "WON",
      contractValue: 200000,
      estimatedDeliveryCost: 140000,
      requiredHours: 140,
      availableCapacityHours: 160,
      deliveryCapacityStatus: "SUFFICIENT",
      expectedMarginPct: 30,
      feasibilityStatus: "APPROVED",
      feasibilityNotes:
        "Revised phase-2 custom BI out of scope; 140h fits within 160h team capacity at 30% margin.",
      leadId: meridianLead.id,
      ownerId: empSales.id,
      clientId: meridianClient.id,
      createdAt: daysAgo(16),
    },
  });

  await prisma.feasibilityCheck.createMany({
    data: [
      {
        dealId: meridianDeal.id,
        contractValue: 200000,
        estimatedDeliveryCost: 165000,
        requiredHours: 210,
        availableCapacityHours: 160,
        expectedMarginPct: 17.5,
        passed: false,
        notes:
          "Rejected: Initial scope required 210h vs 160h delivery capacity available.",
        checkedBy: empDelivery.name,
        createdAt: daysAgo(15),
      },
      {
        dealId: meridianDeal.id,
        contractValue: 200000,
        estimatedDeliveryCost: 140000,
        requiredHours: 140,
        availableCapacityHours: 160,
        expectedMarginPct: 30.0,
        passed: true,
        notes:
          "Approved after scope revision: 140h required <= 160h capacity, 30% margin.",
        checkedBy: empDelivery.name,
        createdAt: daysAgo(14),
      },
    ],
  });

  const crestlineDeal = await prisma.deal.create({
    data: {
      title: "Crestline Distributor Portal",
      companyName: "Crestline Foods",
      contactName: "Nikhil Verma",
      contactEmail: "nikhil@crestlinefoods.in",
      stage: "WON",
      contractValue: 150000,
      estimatedDeliveryCost: 97500,
      requiredHours: 110,
      availableCapacityHours: 140,
      deliveryCapacityStatus: "SUFFICIENT",
      expectedMarginPct: 35,
      feasibilityStatus: "APPROVED",
      feasibilityNotes: "Standard portal deployment within capacity.",
      ownerId: empSales.id,
      clientId: crestlineClient.id,
      createdAt: daysAgo(27),
    },
  });

  await prisma.deal.create({
    data: {
      title: "Vanguard Patient Intake Modernization",
      companyName: "Vanguard Health Systems",
      contactName: "Arjun Menon",
      contactEmail: "amenon@vanguardhealth.in",
      stage: "DISCOVERY",
      contractValue: 420000,
      estimatedDeliveryCost: 280000,
      requiredHours: 240,
      availableCapacityHours: 260,
      deliveryCapacityStatus: "NOT_CHECKED",
      expectedMarginPct: 33.3,
      feasibilityStatus: "PENDING",
      ownerId: empSales.id,
      createdAt: daysAgo(6),
    },
  });

  await prisma.deal.create({
    data: {
      title: "BluePeak Partner Billing Automation",
      companyName: "BluePeak SaaS",
      contactName: "Tanya Deshmukh",
      contactEmail: "tanya@bluepeaksaaS.io",
      stage: "PROPOSAL",
      contractValue: 160000,
      estimatedDeliveryCost: 104000,
      requiredHours: 100,
      availableCapacityHours: 140,
      deliveryCapacityStatus: "NOT_CHECKED",
      expectedMarginPct: 35,
      feasibilityStatus: "PENDING",
      ownerId: empSales.id,
      createdAt: daysAgo(5),
    },
  });

  await prisma.deal.create({
    data: {
      title: "Solstice Multi-Property PMS Sync",
      companyName: "Solstice Hospitality",
      contactName: "Devika Sen",
      contactEmail: "devika@solsticehotels.in",
      stage: "NEGOTIATION",
      contractValue: 280000,
      estimatedDeliveryCost: 210000,
      requiredHours: 220,
      availableCapacityHours: 160,
      deliveryCapacityStatus: "INSUFFICIENT",
      expectedMarginPct: 25,
      feasibilityStatus: "REJECTED",
      rejectionReason:
        "Insufficient delivery capacity (160h available vs 220h required). Scope must be phased before closing.",
      feasibilityNotes: "Awaiting revised phase-1 scope from Sales.",
      ownerId: empSales.id,
      createdAt: daysAgo(3),
    },
  });

  const meridianAgreement = await prisma.agreement.create({
    data: {
      code: "AGR-2026-001",
      title: "Omnichannel POS & ERP Rollout",
      clientId: meridianClient.id,
      dealId: meridianDeal.id,
      contractValue: 200000,
      estimatedDeliveryCost: 140000,
      expectedMarginPct: 30,
      status: "ACTIVE",
      activatedAt: daysAgo(14),
      startDate: daysAgo(14),
      endDate: daysFromNow(45),
      termsSummary:
        "₹80,000 upon agreement activation; ₹1,20,000 upon customer acceptance of delivery.",
    },
  });

  const m1 = await prisma.deliveryMilestone.create({
    data: {
      title: "Environment Setup & Catalog Migration",
      description:
        "Provision production POS tenants and migrate 4,200 retail SKUs across 14 stores.",
      agreementId: meridianAgreement.id,
      clientId: meridianClient.id,
      responsibleEmployeeId: empSolutions.id,
      dueDate: daysAgo(6),
      acceptanceCriteria:
        "All 14 store catalogs synced with zero orphaned barcodes.",
      status: "ACCEPTED",
      submissionNotes:
        "Completed catalog import and verified barcode parity across all 14 store IDs.",
      submittedAt: daysAgo(7),
      submissionCount: 1,
      acceptedAt: daysAgo(6),
      orderIndex: 1,
    },
  });

  const m2 = await prisma.deliveryMilestone.create({
    data: {
      title: "ERP Sync & Final Delivery Acceptance",
      description:
        "End-to-end POS checkout, GST tax-slab sync, and ERP ledger reconciliation.",
      agreementId: meridianAgreement.id,
      clientId: meridianClient.id,
      responsibleEmployeeId: empDelivery.id,
      dueDate: daysFromNow(5),
      acceptanceCriteria:
        "Multi-store checkout passes 100% GST slab verification and daily ERP batch reconciliation.",
      status: "REJECTED",
      submissionNotes:
        "Completed initial ERP webhook bridge and ran staging checkout suite.",
      submittedAt: daysAgo(2),
      submissionCount: 1,
      rejectionReason:
        "GST tax-slab sync failed on bundled SKU variants during multi-store checkout test. Needs corrective fix and verification report.",
      rejectedAt: daysAgo(1),
      orderIndex: 2,
    },
  });

  await prisma.task.create({
    data: {
      title: "Configure 14 retail store POS registers",
      description: "Provision store identifiers and tax profiles.",
      clientId: meridianClient.id,
      milestoneId: m1.id,
      assigneeId: empSolutions.id,
      status: "DONE",
      priority: "MEDIUM",
      dueDate: daysAgo(8),
    },
  });

  await prisma.task.create({
    data: {
      title: "Deploy ERP inventory webhook & ledger sync",
      description: "Connect POS sales ledger to Meridian ERP.",
      clientId: meridianClient.id,
      milestoneId: m2.id,
      assigneeId: empDelivery.id,
      status: "DONE",
      priority: "HIGH",
      dueDate: daysAgo(2),
    },
  });

  const correctiveTask = await prisma.task.create({
    data: {
      title: "Corrective: Fix GST tax-slab sync for bundled SKU variants",
      description:
        "Auto-generated from customer rejection: Resolve GST slab mismatch on bundled SKUs and attach multi-store checkout verification report.",
      clientId: meridianClient.id,
      milestoneId: m2.id,
      assigneeId: empDelivery.id,
      status: "IN_PROGRESS",
      priority: "URGENT",
      dueDate: daysFromNow(2),
      isCorrective: true,
    },
  });

  await prisma.ownershipHandoff.create({
    data: {
      entityType: "TASK",
      taskId: correctiveTask.id,
      fromEmployeeId: empDelivery.id,
      toEmployeeId: empSolutions.id,
      reason:
        "Need Solutions Architect review on GST bundle tax mapping before resubmission.",
      status: "PENDING",
    },
  });

  const bc1 = await prisma.billingCondition.create({
    data: {
      agreementId: meridianAgreement.id,
      title: "Activation Milestone (40%)",
      amount: 80000,
      triggerType: "ON_ACTIVATION",
      orderIndex: 1,
    },
  });

  await prisma.billingCondition.create({
    data: {
      agreementId: meridianAgreement.id,
      title: "Customer Delivery Acceptance (60%)",
      amount: 120000,
      triggerType: "ON_MILESTONE_ACCEPTANCE",
      milestoneId: m2.id,
      orderIndex: 2,
    },
  });

  const inv1 = await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-001",
      clientId: meridianClient.id,
      agreementId: meridianAgreement.id,
      billingConditionId: bc1.id,
      amount: 80000,
      paidAmount: 80000,
      status: "PAID",
      issuedAt: daysAgo(13),
      dueDate: daysAgo(3),
      notes: "Activation tranche upon signing AGR-2026-001.",
    },
  });

  await prisma.payment.create({
    data: {
      invoiceId: inv1.id,
      amount: 80000,
      method: "Bank Transfer (NEFT)",
      reference: "UTR-MER-994120",
      paidAt: daysAgo(10),
      recordedById: empFinance.id,
      notes: "Cleared in full.",
    },
  });

  const crestlineAgreement = await prisma.agreement.create({
    data: {
      code: "AGR-2026-002",
      title: "Distributor Order & Credit Portal",
      clientId: crestlineClient.id,
      dealId: crestlineDeal.id,
      contractValue: 150000,
      estimatedDeliveryCost: 97500,
      expectedMarginPct: 35,
      status: "ACTIVE",
      activatedAt: daysAgo(25),
      startDate: daysAgo(25),
      endDate: daysFromNow(30),
      termsSummary: "₹60,000 activation; ₹90,000 post-UAT sign-off.",
    },
  });

  const crestlineM1 = await prisma.deliveryMilestone.create({
    data: {
      title: "Distributor Portal UAT Build",
      description: "Deploy wholesale order matrix and dealer credit limit rules.",
      agreementId: crestlineAgreement.id,
      clientId: crestlineClient.id,
      responsibleEmployeeId: empSolutions.id,
      dueDate: daysFromNow(7),
      acceptanceCriteria: "25 distributors complete test order cycle.",
      status: "SUBMITTED",
      submissionNotes: "UAT environment live with 25 dealer test accounts.",
      submittedAt: daysAgo(1),
      submissionCount: 1,
      orderIndex: 1,
    },
  });

  await prisma.task.create({
    data: {
      title: "Verify dealer credit limit ledger import",
      clientId: crestlineClient.id,
      milestoneId: crestlineM1.id,
      assigneeId: empSolutions.id,
      status: "DONE",
      priority: "MEDIUM",
      dueDate: daysAgo(2),
    },
  });

  const crestBc1 = await prisma.billingCondition.create({
    data: {
      agreementId: crestlineAgreement.id,
      title: "Activation Fee",
      amount: 60000,
      triggerType: "ON_ACTIVATION",
      orderIndex: 1,
    },
  });

  await prisma.billingCondition.create({
    data: {
      agreementId: crestlineAgreement.id,
      title: "UAT Acceptance Tranche",
      amount: 90000,
      triggerType: "ON_MILESTONE_ACCEPTANCE",
      milestoneId: crestlineM1.id,
      orderIndex: 2,
    },
  });

  await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-002",
      clientId: crestlineClient.id,
      agreementId: crestlineAgreement.id,
      billingConditionId: crestBc1.id,
      amount: 60000,
      paidAmount: 20000,
      status: "PARTIALLY_PAID",
      issuedAt: daysAgo(15),
      dueDate: daysFromNow(5),
      notes: "Partial advance received; ₹40,000 balance pending.",
      payments: {
        create: {
          amount: 20000,
          method: "Bank Transfer (RTGS)",
          reference: "UTR-CRF-31088",
          paidAt: daysAgo(8),
          recordedById: empFinance.id,
        },
      },
    },
  });

  await prisma.supportTicket.createMany({
    data: [
      {
        ticketNumber: "TKT-101",
        clientId: meridianClient.id,
        title: "GST slab rounding mismatch on bundled retail SKUs",
        description:
          "Flagged during customer acceptance testing on Bengaluru flagship POS terminal.",
        priority: "URGENT",
        status: "IN_PROGRESS",
        assigneeId: empDelivery.id,
        dueDate: daysFromNow(2),
      },
      {
        ticketNumber: "TKT-102",
        clientId: crestlineClient.id,
        title: "Add CSV export for distributor aging report",
        description: "Requested by Crestline regional finance team.",
        priority: "MEDIUM",
        status: "OPEN",
        assigneeId: empSolutions.id,
        dueDate: daysFromNow(6),
      },
    ],
  });

  await prisma.commitment.createMany({
    data: [
      {
        clientId: meridianClient.id,
        title: "Deliver verified GST SKU sync patch + test report",
        description:
          "Committed to Meera Kapoor following rejection of Milestone 2.",
        committedBy: "Priya Nair (Delivery Lead)",
        ownerId: empDelivery.id,
        dueDate: daysFromNow(2),
        status: "AT_RISK",
      },
      {
        clientId: crestlineClient.id,
        title: "Complete distributor onboarding webinar",
        description: "Walkthrough session for 25 regional dealers.",
        committedBy: "Ananya Sharma (Solutions)",
        ownerId: empSolutions.id,
        dueDate: daysFromNow(4),
        status: "OPEN",
      },
    ],
  });

  await prisma.renewalReminder.createMany({
    data: [
      {
        clientId: meridianClient.id,
        agreementId: meridianAgreement.id,
        renewalDate: daysFromNow(45),
        estimatedValue: 240000,
        ownerId: empSales.id,
        status: "UPCOMING",
        notes: "Annual Omnichannel Support & Analytics Expansion.",
      },
      {
        clientId: crestlineClient.id,
        agreementId: crestlineAgreement.id,
        renewalDate: daysFromNow(30),
        estimatedValue: 180000,
        ownerId: empSales.id,
        status: "IN_DISCUSSION",
        notes: "Expanding to western region distributors.",
      },
    ],
  });

  await prisma.task.create({
    data: {
      title: "Follow-up call with Meera Kapoor after GST patch verification",
      description: "Confirm customer re-test window.",
      clientId: meridianClient.id,
      assigneeId: empSales.id,
      status: "TODO",
      priority: "HIGH",
      dueDate: daysFromNow(2),
      isFollowUp: true,
    },
  });

  await prisma.activityLog.createMany({
    data: [
      {
        clientId: meridianClient.id,
        dealId: meridianDeal.id,
        leadId: meridianLead.id,
        actorRole: "Sales",
        actorName: empSales.name,
        actionType: "LEAD_QUALIFIED",
        title: "Qualified Meridian Retail lead and converted to Deal",
        detail: "Estimated contract value ₹2,00,000.",
        createdAt: daysAgo(16),
      },
      {
        clientId: meridianClient.id,
        dealId: meridianDeal.id,
        actorRole: "Delivery",
        actorName: empDelivery.name,
        actionType: "FEASIBILITY_REJECTED",
        title: "Feasibility check rejected: Insufficient delivery capacity",
        detail:
          "210h required exceeded 160h team capacity. Scope revision requested.",
        createdAt: daysAgo(15),
      },
      {
        clientId: meridianClient.id,
        dealId: meridianDeal.id,
        actorRole: "Sales",
        actorName: empSales.name,
        actionType: "DEAL_WON",
        title: "Revised deal passed feasibility (30% margin) & marked Won",
        detail:
          "Contract ₹2,00,000, Cost ₹1,40,000, Margin 30%, Capacity 140h/160h.",
        createdAt: daysAgo(14),
      },
      {
        clientId: meridianClient.id,
        actorRole: "Finance",
        actorName: empFinance.name,
        actionType: "INVOICE_PAID",
        title: "Issued & collected INV-2026-001 (₹80,000)",
        detail: "Activation tranche paid via NEFT (UTR-MER-994120).",
        createdAt: daysAgo(10),
      },
      {
        clientId: meridianClient.id,
        actorRole: "Customer",
        actorName: "Meera Kapoor",
        actionType: "MILESTONE_ACCEPTED",
        title: "Accepted Milestone 1: Environment Setup & Catalog Migration",
        detail: "All 14 store catalogs verified.",
        createdAt: daysAgo(6),
      },
      {
        clientId: meridianClient.id,
        actorRole: "Delivery",
        actorName: empDelivery.name,
        actionType: "MILESTONE_SUBMITTED",
        title: "Submitted Milestone 2: ERP Sync & Final Delivery Acceptance",
        detail: "Submitted for customer acceptance review.",
        createdAt: daysAgo(2),
      },
      {
        clientId: meridianClient.id,
        actorRole: "Customer",
        actorName: "Meera Kapoor",
        actionType: "MILESTONE_REJECTED",
        title: "Customer rejected Milestone 2 — ₹1,20,000 placed at risk",
        detail:
          "Reason: GST tax-slab sync failed on bundled SKU variants. Corrective task & support ticket created; second invoice blocked.",
        createdAt: daysAgo(1),
      },
      {
        clientId: crestlineClient.id,
        actorRole: "Delivery",
        actorName: empSolutions.name,
        actionType: "MILESTONE_SUBMITTED",
        title: "Submitted Crestline Distributor Portal UAT Build",
        detail: "Awaiting customer acceptance for ₹90,000 billing milestone.",
        createdAt: daysAgo(1),
      },
    ],
  });

  return { mode, seeded: true };
}
