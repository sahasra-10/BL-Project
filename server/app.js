import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { prisma } from "./prisma.js";
import { resetDemoDatabase } from "./seed-data.js";
import {
  computeRevenueAtRisk,
  DEAL_STAGES,
  evaluateBillingConditionEligibility,
  evaluateFeasibility,
} from "../src/lib/domain.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "..", "dist");

function formatCode(prefix, count) {
  return `${prefix}-${String(count + 1).padStart(3, "0")}`;
}

export function createApp({ serveStatic = false } = {}) {
  const app = express();
  app.use(express.json());

  // 1. Dashboard
  app.get("/api/dashboard", async (_req, res, next) => {
    try {
      const now = new Date();
      const [
        totalLeads,
        activeDealsList,
        allDeals,
        activeClientsCount,
        billingConditions,
        invoices,
        submittedMilestones,
        rejectedMilestones,
        pendingHandoffs,
        infeasibleDeals,
        urgentTickets,
        upcomingRenewals,
        recentActivity,
        employees,
        allMilestonesList,
        meridianClient,
        meridianLead,
        meridianDeal,
      ] = await Promise.all([
        prisma.lead.count(),
        prisma.deal.findMany({
          where: { stage: { in: ["DISCOVERY", "PROPOSAL", "NEGOTIATION"] } },
        }),
        prisma.deal.findMany({ select: { stage: true, contractValue: true } }),
        prisma.client.count({
          where: { status: { in: ["ACTIVE", "ONBOARDING", "AT_RISK"] } },
        }),
        prisma.billingCondition.findMany({
          include: {
            agreement: {
              include: { client: { select: { id: true, name: true } } },
            },
            milestone: {
              select: {
                id: true,
                title: true,
                status: true,
                dueDate: true,
                rejectionReason: true,
              },
            },
            invoice: {
              select: {
                id: true,
                invoiceNumber: true,
                status: true,
                amount: true,
                paidAmount: true,
              },
            },
          },
        }),
        prisma.invoice.findMany({
          include: { client: { select: { id: true, name: true } } },
        }),
        prisma.deliveryMilestone.findMany({
          where: { status: "SUBMITTED" },
          include: {
            client: { select: { id: true, name: true } },
            responsibleEmployee: { select: { name: true } },
          },
        }),
        prisma.deliveryMilestone.findMany({
          where: { status: "REJECTED" },
          include: {
            client: { select: { id: true, name: true } },
            responsibleEmployee: { select: { name: true } },
          },
        }),
        prisma.ownershipHandoff.findMany({
          where: { status: "PENDING" },
          include: {
            fromEmployee: { select: { name: true } },
            toEmployee: { select: { name: true } },
            milestone: { select: { title: true, clientId: true } },
            task: { select: { title: true, clientId: true } },
          },
        }),
        prisma.deal.findMany({
          where: {
            stage: { notIn: ["WON", "LOST"] },
            feasibilityStatus: "REJECTED",
          },
        }),
        prisma.supportTicket.findMany({
          where: {
            status: { in: ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] },
            priority: { in: ["HIGH", "URGENT"] },
          },
          include: { client: { select: { id: true, name: true } } },
        }),
        prisma.renewalReminder.findMany({
          where: {
            status: { in: ["UPCOMING", "IN_DISCUSSION", "AT_RISK"] },
            renewalDate: {
              lte: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
            },
          },
          include: { client: { select: { id: true, name: true } } },
        }),
        prisma.activityLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 14,
          include: { client: { select: { id: true, name: true } } },
        }),
        prisma.employee.findMany({ orderBy: { name: "asc" } }),
        prisma.deliveryMilestone.findMany({ select: { status: true } }),
        prisma.client.findFirst({
          where: { name: { contains: "Meridian" } },
          include: {
            agreements: {
              include: {
                milestones: true,
                billingConditions: { include: { invoice: true, milestone: true } },
              },
            },
            invoices: true,
          },
        }),
        prisma.lead.findFirst({ where: { companyName: { contains: "Meridian" } } }),
        prisma.deal.findFirst({
          where: { companyName: { contains: "Meridian" } },
          include: { feasibilityChecks: true },
        }),
      ]);

      const pipelineValue = activeDealsList.reduce(
        (sum, d) => sum + d.contractValue,
        0
      );
      const { totalAtRisk: revenueAtRisk, items: revenueAtRiskItems } =
        computeRevenueAtRisk(billingConditions, now);

      const unpaidInvoices = invoices.filter((inv) => inv.status !== "PAID");
      const outstandingInvoicesAmount = unpaidInvoices.reduce(
        (sum, inv) => sum + Math.max(0, inv.amount - inv.paidAmount),
        0
      );

      const pendingApprovals =
        submittedMilestones.length +
        pendingHandoffs.length +
        infeasibleDeals.length;

      const stageOrder = ["DISCOVERY", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];
      const pipelineByStage = stageOrder.map((stage) => {
        const matching = allDeals.filter((d) => d.stage === stage);
        return {
          stage: stage.charAt(0) + stage.slice(1).toLowerCase(),
          count: matching.length,
          value: matching.reduce((s, d) => s + d.contractValue, 0),
        };
      });

      const totalContracted = billingConditions.reduce((s, b) => s + b.amount, 0);
      const totalCollected = invoices.reduce((s, i) => s + i.paidAmount, 0);
      const eligibleUnbilled = billingConditions
        .filter((bc) => evaluateBillingConditionEligibility(bc).eligible)
        .reduce((s, bc) => s + bc.amount, 0);

      const needsAttention = [];

      for (const risk of revenueAtRiskItems) {
        needsAttention.push({
          id: `risk-${risk.billingConditionId}`,
          severity: "critical",
          category: "Revenue at Risk",
          title: `${risk.clientName}: ₹${risk.amount.toLocaleString("en-IN")} blocked`,
          subtitle: `${risk.milestoneTitle} (${risk.riskReasons.join(", ")})`,
          href: `/clients/${risk.clientId}`,
          actionLabel: "Resolve delivery",
        });
      }

      for (const ms of submittedMilestones) {
        needsAttention.push({
          id: `ms-sub-${ms.id}`,
          severity: "warning",
          category: "Customer Acceptance",
          title: `${ms.client.name}: "${ms.title}" awaiting review`,
          subtitle: `Submitted by ${ms.responsibleEmployee.name}`,
          href: "/portal",
          actionLabel: "Review in Portal",
        });
      }

      for (const ho of pendingHandoffs) {
        const targetTitle = ho.milestone?.title ?? ho.task?.title ?? "Work item";
        needsAttention.push({
          id: `ho-${ho.id}`,
          severity: "warning",
          category: "Ownership Handoff",
          title: `Handoff pending: ${targetTitle}`,
          subtitle: `${ho.fromEmployee.name} → ${ho.toEmployee.name} (acceptance required)`,
          href: "/delivery",
          actionLabel: "Accept handoff",
        });
      }

      for (const deal of infeasibleDeals) {
        needsAttention.push({
          id: `deal-inf-${deal.id}`,
          severity: "warning",
          category: "Feasibility Blocked",
          title: `${deal.companyName}: Capacity insufficient`,
          subtitle: `${deal.requiredHours}h required vs ${deal.availableCapacityHours}h available`,
          href: "/pipeline",
          actionLabel: "Revise deal",
        });
      }

      for (const tkt of urgentTickets) {
        needsAttention.push({
          id: `tkt-${tkt.id}`,
          severity: tkt.priority === "URGENT" ? "critical" : "info",
          category: "Support Escalation",
          title: `${tkt.ticketNumber}: ${tkt.title}`,
          subtitle: `${tkt.client.name} · ${tkt.priority} priority`,
          href: "/support",
          actionLabel: "View ticket",
        });
      }

      for (const ren of upcomingRenewals) {
        needsAttention.push({
          id: `ren-${ren.id}`,
          severity: "info",
          category: "Renewal Upcoming",
          title: `${ren.client.name} renewal due`,
          subtitle: `Est. value ₹${ren.estimatedValue.toLocaleString("en-IN")}`,
          href: "/support",
          actionLabel: "Manage renewal",
        });
      }

      for (const rej of rejectedMilestones) {
        const alreadyListed = revenueAtRiskItems.some(
          (r) => r.milestoneId === rej.id
        );
        if (!alreadyListed) {
          needsAttention.push({
            id: `rej-${rej.id}`,
            severity: "critical",
            category: "Rejected Delivery",
            title: `${rej.client.name}: "${rej.title}" rejected`,
            subtitle: rej.rejectionReason ?? "Corrective action required",
            href: "/delivery",
            actionLabel: "Fix & resubmit",
          });
        }
      }

      const meridianAgreement = meridianClient?.agreements[0] ?? null;
      const meridianInvoices = meridianClient?.invoices ?? [];
      const meridianMilestones = meridianAgreement?.milestones ?? [];
      const meridianBC2 = meridianAgreement?.billingConditions.find(
        (b) => b.triggerType === "ON_MILESTONE_ACCEPTANCE"
      );
      const meridianSecondMilestone =
        meridianBC2?.milestone ??
        meridianMilestones[meridianMilestones.length - 1] ??
        null;
      const meridianInvoice1 =
        meridianInvoices.find((i) => i.amount === 80000) ?? meridianInvoices[0];
      const meridianInvoice2 =
        meridianInvoices.find((i) => i.billingConditionId === meridianBC2?.id) ??
        null;

      const journeyStatus = {
        step1LeadQualified:
          meridianLead?.status === "QUALIFIED" ||
          meridianLead?.status === "CONVERTED",
        step2ConvertedToDeal: Boolean(meridianDeal),
        step3RejectedInfeasible: Boolean(
          meridianDeal?.feasibilityChecks.some((f) => !f.passed)
        ),
        step4DealWon: meridianDeal?.stage === "WON",
        step5AgreementCreated: Boolean(meridianAgreement),
        step6FirstInvoiceGenerated: Boolean(meridianInvoice1),
        step7WorkSubmitted: Boolean(
          meridianSecondMilestone && meridianSecondMilestone.submissionCount > 0
        ),
        step8CustomerRejected:
          meridianSecondMilestone?.status === "REJECTED" ||
          (meridianSecondMilestone?.rejectionReason != null &&
            meridianSecondMilestone.submissionCount >= 1),
        step9RevenueAtRiskShown:
          revenueAtRisk >= 120000 ||
          Boolean(meridianSecondMilestone?.rejectionReason && meridianBC2),
        step10SecondInvoiceBlocked:
          (Boolean(meridianBC2) &&
            !meridianInvoice2 &&
            meridianSecondMilestone?.status !== "ACCEPTED") ||
          Boolean(meridianSecondMilestone?.rejectionReason && meridianBC2),
        step11Resubmitted:
          Boolean(
            meridianSecondMilestone &&
              meridianSecondMilestone.submissionCount >= 2 &&
              meridianSecondMilestone.status === "SUBMITTED"
          ) || meridianSecondMilestone?.status === "ACCEPTED",
        step12CustomerAccepted: meridianSecondMilestone?.status === "ACCEPTED",
        step13SecondInvoiceEligibleOrIssued:
          meridianSecondMilestone?.status === "ACCEPTED",
        step14PaymentRecorded:
          Boolean(meridianInvoice2 && meridianInvoice2.status === "PAID") ||
          (meridianInvoices.length >= 2 &&
            meridianInvoices.every((i) => i.status === "PAID")),
      };

      const milestoneBreakdown = [
        {
          name: "Accepted",
          value: allMilestonesList.filter((m) => m.status === "ACCEPTED").length,
          color: "#10b981",
        },
        {
          name: "In Progress",
          value: allMilestonesList.filter(
            (m) => m.status === "IN_PROGRESS" || m.status === "PENDING"
          ).length,
          color: "#0ea5e9",
        },
        {
          name: "Pending Review",
          value: allMilestonesList.filter((m) => m.status === "SUBMITTED").length,
          color: "#f59e0b",
        },
        {
          name: "Rejected",
          value: allMilestonesList.filter((m) => m.status === "REJECTED").length,
          color: "#e11d48",
        },
      ].filter((item) => item.value > 0);

      const teamCapacity = employees.map((e) => ({
        name: e.name.split(" ")[0],
        fullName: e.name,
        role: e.title,
        allocated: e.allocatedHours,
        available: Math.max(0, e.weeklyCapacityHours - e.allocatedHours),
        capacity: e.weeklyCapacityHours,
        utilizationPct:
          e.weeklyCapacityHours > 0
            ? Math.round((e.allocatedHours / e.weeklyCapacityHours) * 100)
            : 0,
      }));

      res.json({
        metrics: {
          totalLeads,
          activeDeals: activeDealsList.length,
          activeClients: activeClientsCount,
          pipelineValue,
          revenueAtRisk,
          outstandingInvoicesAmount,
          outstandingInvoicesCount: unpaidInvoices.length,
          pendingApprovals,
          pendingApprovalsBreakdown: {
            customerAcceptances: submittedMilestones.length,
            ownershipHandoffs: pendingHandoffs.length,
            feasibilityReviews: infeasibleDeals.length,
          },
        },
        revenueAtRiskItems,
        needsAttention: needsAttention.slice(0, 8),
        recentActivity,
        pipelineByStage,
        milestoneBreakdown,
        teamCapacity,
        financialLifecycle: [
          { name: "Contracted", amount: totalContracted },
          { name: "Collected", amount: totalCollected },
          { name: "Outstanding", amount: outstandingInvoicesAmount },
          { name: "Eligible Unbilled", amount: eligibleUnbilled },
          { name: "At Risk", amount: revenueAtRisk },
        ],
        employees,
        journeyStatus,
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. Reset Demo Data
  app.post("/api/reset", async (req, res, next) => {
    try {
      const mode = req.body?.mode === "clean" ? "clean" : "default";
      const result = await resetDemoDatabase(mode);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // 3. Leads
  app.get("/api/leads", async (_req, res, next) => {
    try {
      const leads = await prisma.lead.findMany({
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          deal: { select: { id: true, stage: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      res.json({ leads });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/leads", async (req, res, next) => {
    try {
      const body = req.body || {};
      const companyName = String(body.companyName ?? "").trim();
      const contactName = String(body.contactName ?? "").trim();
      const contactEmail = String(body.contactEmail ?? "").trim();
      const industry = String(body.industry ?? "Retail & Commerce").trim();
      const source = String(body.source ?? "Inbound").trim();
      const estimatedValue = Number(body.estimatedValue ?? 0);
      const notes = body.notes ? String(body.notes).trim() : null;
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");

      if (!companyName || !contactName || !contactEmail) {
        return res
          .status(400)
          .json({ error: "Company name, contact name, and contact email are required." });
      }
      if (!Number.isFinite(estimatedValue) || estimatedValue <= 0) {
        return res
          .status(400)
          .json({ error: "Estimated contract value must be greater than zero." });
      }

      let ownerId = body.ownerId ? String(body.ownerId) : "";
      if (!ownerId) {
        const salesEmp = await prisma.employee.findFirst({
          where: { role: "SALES" },
        });
        if (!salesEmp) {
          return res
            .status(400)
            .json({ error: "No employee available to own lead." });
        }
        ownerId = salesEmp.id;
      }

      const lead = await prisma.lead.create({
        data: {
          companyName,
          contactName,
          contactEmail,
          industry,
          source,
          status: body.status === "QUALIFIED" ? "QUALIFIED" : "NEW",
          estimatedValue: Math.round(estimatedValue),
          notes,
          ownerId,
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
        },
      });

      await prisma.activityLog.create({
        data: {
          leadId: lead.id,
          actorRole,
          actorName,
          actionType: "LEAD_CREATED",
          title: `Created lead for ${lead.companyName}`,
          detail: `Estimated value ₹${lead.estimatedValue.toLocaleString("en-IN")} (${lead.status}).`,
        },
      });

      res.status(201).json({ lead });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/leads/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.lead.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: "Lead not found" });

      const body = req.body || {};
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");
      const allowed = [
        "NEW",
        "CONTACTED",
        "QUALIFIED",
        "DISQUALIFIED",
        "CONVERTED",
      ];
      if (body.status && !allowed.includes(body.status)) {
        return res.status(400).json({ error: "Invalid lead status." });
      }
      if (existing.status === "CONVERTED" && body.status && body.status !== "CONVERTED") {
        return res
          .status(422)
          .json({ error: "Converted leads cannot change status." });
      }

      const updated = await prisma.lead.update({
        where: { id },
        data: {
          companyName: body.companyName ?? existing.companyName,
          contactName: body.contactName ?? existing.contactName,
          contactEmail: body.contactEmail ?? existing.contactEmail,
          industry: body.industry ?? existing.industry,
          source: body.source ?? existing.source,
          status: body.status ?? existing.status,
          estimatedValue:
            body.estimatedValue !== undefined
              ? Math.round(Number(body.estimatedValue))
              : existing.estimatedValue,
          notes: body.notes !== undefined ? body.notes : existing.notes,
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          deal: { select: { id: true, stage: true, title: true } },
        },
      });

      if (body.status && body.status !== existing.status) {
        await prisma.activityLog.create({
          data: {
            leadId: updated.id,
            actorRole,
            actorName,
            actionType: `LEAD_${updated.status}`,
            title: `Lead ${updated.companyName} marked ${updated.status}`,
            detail: `Updated from ${existing.status} to ${updated.status}.`,
          },
        });
      }

      res.json({ lead: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/leads/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const lead = await prisma.lead.findUnique({
        where: { id },
        include: { deal: true },
      });
      if (!lead) return res.status(404).json({ error: "Lead not found" });
      if (lead.deal) {
        return res
          .status(422)
          .json({ error: "This lead has already been converted into a deal." });
      }
      if (lead.status !== "QUALIFIED") {
        return res.status(422).json({
          error:
            "Only QUALIFIED leads can be converted into a deal. Qualify the lead first.",
        });
      }

      const body = req.body || {};
      const contractValue = Math.round(
        Number(body.contractValue ?? lead.estimatedValue)
      );
      const estimatedDeliveryCost = Math.round(
        Number(body.estimatedDeliveryCost ?? Math.round(contractValue * 0.7))
      );
      const requiredHours = Math.round(Number(body.requiredHours ?? 140));
      const availableCapacityHours = Math.round(
        Number(body.availableCapacityHours ?? 160)
      );
      const title = String(
        body.title ?? `${lead.companyName} Implementation`
      ).trim();
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");

      const expectedMarginPct =
        contractValue > 0
          ? Number(
              (
                ((contractValue - estimatedDeliveryCost) / contractValue) *
                100
              ).toFixed(1)
            )
          : 0;

      const deal = await prisma.deal.create({
        data: {
          title,
          companyName: lead.companyName,
          contactName: lead.contactName,
          contactEmail: lead.contactEmail,
          stage: "DISCOVERY",
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
          deliveryCapacityStatus: "NOT_CHECKED",
          expectedMarginPct,
          feasibilityStatus: "PENDING",
          leadId: lead.id,
          ownerId: lead.ownerId,
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          feasibilityChecks: true,
        },
      });

      await prisma.lead.update({
        where: { id: lead.id },
        data: { status: "CONVERTED" },
      });

      await prisma.activityLog.create({
        data: {
          leadId: lead.id,
          dealId: deal.id,
          actorRole,
          actorName,
          actionType: "LEAD_CONVERTED",
          title: `Converted ${lead.companyName} lead to Deal`,
          detail: `Created deal "${deal.title}" (₹${deal.contractValue.toLocaleString("en-IN")}) in Discovery.`,
        },
      });

      res.status(201).json({ deal });
    } catch (err) {
      next(err);
    }
  });

  // 4. Deals
  app.get("/api/deals", async (_req, res, next) => {
    try {
      const deals = await prisma.deal.findMany({
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          client: { select: { id: true, name: true } },
          agreement: { select: { id: true, code: true, status: true } },
          feasibilityChecks: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      });
      res.json({ deals });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/deals", async (req, res, next) => {
    try {
      const body = req.body || {};
      const title = String(body.title ?? "").trim();
      const companyName = String(body.companyName ?? "").trim();
      const contactName = String(body.contactName ?? "").trim();
      const contactEmail = String(body.contactEmail ?? "").trim();
      const contractValue = Math.round(Number(body.contractValue ?? 0));
      const estimatedDeliveryCost = Math.round(
        Number(body.estimatedDeliveryCost ?? 0)
      );
      const requiredHours = Math.round(Number(body.requiredHours ?? 140));
      const availableCapacityHours = Math.round(
        Number(body.availableCapacityHours ?? 160)
      );
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");

      if (!title || !companyName || !contactName || !contactEmail) {
        return res.status(400).json({
          error: "Deal title, company name, contact name, and email are required.",
        });
      }
      if (contractValue <= 0) {
        return res
          .status(400)
          .json({ error: "Contract value must be greater than zero." });
      }

      let ownerId = body.ownerId ? String(body.ownerId) : "";
      if (!ownerId) {
        const salesEmp = await prisma.employee.findFirst({
          where: { role: "SALES" },
        });
        if (!salesEmp) {
          return res.status(400).json({ error: "No sales owner found." });
        }
        ownerId = salesEmp.id;
      }

      const evalRes = evaluateFeasibility({
        contractValue,
        estimatedDeliveryCost,
        requiredHours,
        availableCapacityHours,
      });

      const deal = await prisma.deal.create({
        data: {
          title,
          companyName,
          contactName,
          contactEmail,
          stage: "DISCOVERY",
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
          deliveryCapacityStatus: "NOT_CHECKED",
          expectedMarginPct: evalRes.expectedMarginPct,
          feasibilityStatus: "PENDING",
          ownerId,
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          feasibilityChecks: true,
        },
      });

      await prisma.activityLog.create({
        data: {
          dealId: deal.id,
          actorRole,
          actorName,
          actionType: "DEAL_CREATED",
          title: `Created deal "${deal.title}"`,
          detail: `${deal.companyName} · ₹${deal.contractValue.toLocaleString("en-IN")}.`,
        },
      });

      res.status(201).json({ deal });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/deals/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.deal.findUnique({
        where: { id },
        include: { client: true },
      });
      if (!existing) return res.status(404).json({ error: "Deal not found" });

      const body = req.body || {};
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");

      const nextStage = body.stage ? String(body.stage) : existing.stage;
      if (!DEAL_STAGES.includes(nextStage)) {
        return res.status(400).json({ error: "Invalid deal stage." });
      }

      const contractValue =
        body.contractValue !== undefined
          ? Math.round(Number(body.contractValue))
          : existing.contractValue;
      const estimatedDeliveryCost =
        body.estimatedDeliveryCost !== undefined
          ? Math.round(Number(body.estimatedDeliveryCost))
          : existing.estimatedDeliveryCost;
      const requiredHours =
        body.requiredHours !== undefined
          ? Math.round(Number(body.requiredHours))
          : existing.requiredHours;
      const availableCapacityHours =
        body.availableCapacityHours !== undefined
          ? Math.round(Number(body.availableCapacityHours))
          : existing.availableCapacityHours;

      const termsModified =
        contractValue !== existing.contractValue ||
        estimatedDeliveryCost !== existing.estimatedDeliveryCost ||
        requiredHours !== existing.requiredHours ||
        availableCapacityHours !== existing.availableCapacityHours;

      const expectedMarginPct =
        contractValue > 0
          ? Number(
              (
                ((contractValue - estimatedDeliveryCost) / contractValue) *
                100
              ).toFixed(1)
            )
          : 0;

      if (nextStage === "WON" && existing.stage !== "WON") {
        if (termsModified) {
          return res.status(422).json({
            error:
              "Deal financials or capacity were modified. Run and pass the feasibility check before marking Won.",
          });
        }
        const check = evaluateFeasibility({
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
        });
        if (existing.feasibilityStatus !== "APPROVED" || !check.passed) {
          return res.status(422).json({
            error:
              check.failureReason ??
              "Feasibility check must be approved with sufficient delivery capacity before marking this deal Won.",
            code: "FEASIBILITY_BLOCKED",
          });
        }
      }

      let clientId = existing.clientId;
      let createdClient = null;
      if (nextStage === "WON" && !clientId) {
        const existingClient = await prisma.client.findFirst({
          where: { name: existing.companyName },
        });
        if (existingClient) {
          clientId = existingClient.id;
        } else {
          createdClient = await prisma.client.create({
            data: {
              name: existing.companyName,
              industry: "Enterprise Client",
              primaryContactName: existing.contactName,
              primaryContactEmail: existing.contactEmail,
              status: "ONBOARDING",
              accountOwnerId: existing.ownerId,
            },
          });
          clientId = createdClient.id;
        }
      }

      const updated = await prisma.deal.update({
        where: { id },
        data: {
          title:
            body.title !== undefined ? String(body.title).trim() : existing.title,
          stage: nextStage,
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
          expectedMarginPct,
          lostReason:
            nextStage === "LOST"
              ? String(body.lostReason ?? "Closed lost")
              : existing.lostReason,
          clientId,
          ...(termsModified
            ? {
                feasibilityStatus: "PENDING",
                deliveryCapacityStatus: "NOT_CHECKED",
                rejectionReason: null,
              }
            : {}),
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          client: { select: { id: true, name: true } },
          agreement: { select: { id: true, code: true, status: true } },
          feasibilityChecks: { orderBy: { createdAt: "desc" } },
        },
      });

      if (nextStage !== existing.stage) {
        await prisma.activityLog.create({
          data: {
            dealId: updated.id,
            clientId: updated.clientId,
            actorRole,
            actorName,
            actionType: nextStage === "WON" ? "DEAL_WON" : "DEAL_STAGE_CHANGED",
            title:
              nextStage === "WON"
                ? `Deal Won: ${updated.companyName} (${updated.expectedMarginPct}% margin)`
                : `Moved "${updated.title}" to ${nextStage}`,
            detail:
              nextStage === "WON"
                ? `Client workspace created for ${updated.companyName}. Ready to configure agreement.`
                : `Stage transitioned from ${existing.stage} to ${nextStage}.`,
          },
        });
      }

      res.json({ deal: updated, createdClient });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/deals/:id/feasibility", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.deal.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: "Deal not found" });

      const body = req.body || {};
      const contractValue = Math.round(
        Number(body.contractValue ?? existing.contractValue)
      );
      const estimatedDeliveryCost = Math.round(
        Number(body.estimatedDeliveryCost ?? existing.estimatedDeliveryCost)
      );
      const requiredHours = Math.round(
        Number(body.requiredHours ?? existing.requiredHours)
      );
      const availableCapacityHours = Math.round(
        Number(body.availableCapacityHours ?? existing.availableCapacityHours)
      );
      const notes = body.notes ? String(body.notes).trim() : null;
      const actorRole = String(body.actorRole ?? "Delivery");
      const actorName = String(body.actorName ?? "Priya Nair");

      const evaluation = evaluateFeasibility({
        contractValue,
        estimatedDeliveryCost,
        requiredHours,
        availableCapacityHours,
      });

      await prisma.feasibilityCheck.create({
        data: {
          dealId: existing.id,
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
          expectedMarginPct: evaluation.expectedMarginPct,
          passed: evaluation.passed,
          notes: notes ?? evaluation.failureReason ?? "Feasibility passed.",
          checkedBy: actorName,
        },
      });

      const updated = await prisma.deal.update({
        where: { id: existing.id },
        data: {
          contractValue,
          estimatedDeliveryCost,
          requiredHours,
          availableCapacityHours,
          expectedMarginPct: evaluation.expectedMarginPct,
          deliveryCapacityStatus: evaluation.deliveryCapacityStatus,
          feasibilityStatus: evaluation.feasibilityStatus,
          feasibilityNotes: notes ?? existing.feasibilityNotes,
          rejectionReason: evaluation.failureReason,
        },
        include: {
          owner: { select: { id: true, name: true, avatarInitials: true } },
          client: { select: { id: true, name: true } },
          agreement: { select: { id: true, code: true, status: true } },
          feasibilityChecks: { orderBy: { createdAt: "desc" } },
        },
      });

      await prisma.activityLog.create({
        data: {
          dealId: updated.id,
          clientId: updated.clientId,
          actorRole,
          actorName,
          actionType: evaluation.passed
            ? "FEASIBILITY_APPROVED"
            : "FEASIBILITY_REJECTED",
          title: evaluation.passed
            ? `Feasibility approved for ${updated.companyName} (${evaluation.expectedMarginPct}% margin)`
            : `Feasibility rejected for ${updated.companyName}: Capacity insufficient`,
          detail:
            evaluation.failureReason ??
            `Contract ₹${contractValue.toLocaleString("en-IN")}, Cost ₹${estimatedDeliveryCost.toLocaleString("en-IN")}, ${requiredHours}h/${availableCapacityHours}h capacity.`,
        },
      });

      res.json({ deal: updated, evaluation });
    } catch (err) {
      next(err);
    }
  });

  // 5. Clients & Agreements
  app.get("/api/clients", async (_req, res, next) => {
    try {
      const clients = await prisma.client.findMany({
        include: {
          accountOwner: { select: { id: true, name: true, avatarInitials: true } },
          agreements: {
            include: {
              milestones: true,
              billingConditions: { include: { invoice: true, milestone: true } },
            },
          },
          deals: {
            where: { stage: "WON" },
            select: { id: true, title: true, contractValue: true },
          },
          invoices: true,
          tickets: { where: { status: { notIn: ["RESOLVED", "CLOSED"] } } },
        },
        orderBy: { createdAt: "desc" },
      });

      const enriched = clients.map((c) => {
        const conditions = c.agreements.flatMap((a) =>
          a.billingConditions.map((bc) => ({
            ...bc,
            agreement: {
              id: a.id,
              code: a.code,
              title: a.title,
              status: a.status,
              clientId: c.id,
              client: { id: c.id, name: c.name },
            },
          }))
        );
        const { totalAtRisk } = computeRevenueAtRisk(conditions);
        const totalContractValue = c.agreements.reduce(
          (s, a) => s + a.contractValue,
          0
        );
        const outstandingBalance = c.invoices.reduce(
          (s, i) => s + Math.max(0, i.amount - i.paidAmount),
          0
        );

        return {
          ...c,
          totalContractValue,
          outstandingBalance,
          revenueAtRisk: totalAtRisk,
          openTicketCount: c.tickets.length,
        };
      });

      const wonDealsWithoutAgreement = await prisma.deal.findMany({
        where: { stage: "WON", agreement: null },
        include: { client: true, owner: { select: { id: true, name: true } } },
      });

      res.json({ clients: enriched, wonDealsWithoutAgreement });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/clients/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const client = await prisma.client.findUnique({
        where: { id },
        include: {
          accountOwner: true,
          deals: {
            include: {
              feasibilityChecks: { orderBy: { createdAt: "desc" } },
              agreement: { select: { id: true } },
            },
          },
          agreements: {
            include: {
              milestones: {
                orderBy: { orderIndex: "asc" },
                include: {
                  responsibleEmployee: true,
                  tasks: {
                    orderBy: { createdAt: "asc" },
                    include: {
                      assignee: true,
                      handoffs: {
                        where: { status: "PENDING" },
                        include: { fromEmployee: true, toEmployee: true },
                      },
                    },
                  },
                  handoffs: {
                    where: { status: "PENDING" },
                    include: { fromEmployee: true, toEmployee: true },
                  },
                  billingConditions: { include: { invoice: true } },
                },
              },
              billingConditions: {
                orderBy: { orderIndex: "asc" },
                include: {
                  milestone: true,
                  invoice: {
                    include: { payments: { include: { recordedBy: true } } },
                  },
                },
              },
            },
          },
          tasks: {
            orderBy: { createdAt: "desc" },
            include: {
              assignee: true,
              milestone: { select: { id: true, title: true } },
              handoffs: {
                where: { status: "PENDING" },
                include: { fromEmployee: true, toEmployee: true },
              },
            },
          },
          invoices: {
            orderBy: { issuedAt: "desc" },
            include: {
              billingCondition: true,
              payments: {
                orderBy: { paidAt: "desc" },
                include: { recordedBy: true },
              },
            },
          },
          tickets: { orderBy: { createdAt: "desc" }, include: { assignee: true } },
          commitments: { orderBy: { dueDate: "asc" }, include: { owner: true } },
          renewalReminders: {
            orderBy: { renewalDate: "asc" },
            include: { owner: true, agreement: { select: { code: true } } },
          },
          activities: { orderBy: { createdAt: "desc" }, take: 50 },
        },
      });
      if (!client) return res.status(404).json({ error: "Client not found" });

      const allConditions = client.agreements.flatMap((a) =>
        a.billingConditions.map((bc) => ({
          ...bc,
          agreement: {
            id: a.id,
            code: a.code,
            title: a.title,
            status: a.status,
            clientId: client.id,
            client: { id: client.id, name: client.name },
          },
        }))
      );

      const { totalAtRisk: revenueAtRisk, items: revenueAtRiskItems } =
        computeRevenueAtRisk(allConditions);

      const billingConditionsWithEligibility = allConditions.map((bc) => ({
        ...bc,
        eligibility: evaluateBillingConditionEligibility(bc),
      }));

      const employees = await prisma.employee.findMany({
        orderBy: { name: "asc" },
      });

      res.json({
        client,
        revenueAtRisk,
        revenueAtRiskItems,
        billingConditionsWithEligibility,
        employees,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/agreements", async (_req, res, next) => {
    try {
      const agreements = await prisma.agreement.findMany({
        include: {
          client: true,
          milestones: { orderBy: { orderIndex: "asc" } },
          billingConditions: { orderBy: { orderIndex: "asc" } },
        },
        orderBy: { createdAt: "desc" },
      });
      res.json({ agreements });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/agreements", async (req, res, next) => {
    try {
      const body = req.body || {};
      const clientId = String(body.clientId ?? "").trim();
      const dealId = body.dealId ? String(body.dealId).trim() : null;
      const title = String(body.title ?? "").trim();
      const contractValue = Math.round(Number(body.contractValue ?? 0));
      const estimatedDeliveryCost = Math.round(
        Number(body.estimatedDeliveryCost ?? 0)
      );
      const termsSummary = body.termsSummary
        ? String(body.termsSummary).trim()
        : null;
      const actorRole = String(body.actorRole ?? "Sales");
      const actorName = String(body.actorName ?? "Aarav Mehta");

      const milestonesInput = Array.isArray(body.milestones)
        ? body.milestones
        : [];
      const billingInput = Array.isArray(body.billingConditions)
        ? body.billingConditions
        : [];

      if (!clientId || !title || contractValue <= 0) {
        return res.status(400).json({
          error:
            "Client, agreement title, and positive contract value are required.",
        });
      }
      if (milestonesInput.length === 0) {
        return res
          .status(400)
          .json({ error: "At least one delivery milestone is required." });
      }
      if (billingInput.length === 0) {
        return res
          .status(400)
          .json({ error: "At least one billing condition is required." });
      }

      const client = await prisma.client.findUnique({ where: { id: clientId } });
      if (!client) return res.status(404).json({ error: "Client not found" });

      if (dealId) {
        const deal = await prisma.deal.findUnique({ where: { id: dealId } });
        if (!deal) return res.status(404).json({ error: "Deal not found" });
        if (deal.stage !== "WON") {
          return res.status(422).json({
            error: "An agreement can only be created from a WON deal.",
          });
        }
        const existingAgreement = await prisma.agreement.findUnique({
          where: { dealId },
        });
        if (existingAgreement) {
          return res
            .status(422)
            .json({ error: "An agreement already exists for this deal." });
        }
      }

      const billingSum = billingInput.reduce(
        (sum, b) => sum + Math.round(Number(b.amount ?? 0)),
        0
      );
      if (billingSum > contractValue) {
        return res.status(422).json({
          error: `Total billing schedule (₹${billingSum.toLocaleString("en-IN")}) exceeds contract value (₹${contractValue.toLocaleString("en-IN")}).`,
        });
      }

      const expectedMarginPct =
        contractValue > 0
          ? Number(
              (
                ((contractValue - estimatedDeliveryCost) / contractValue) *
                100
              ).toFixed(1)
            )
          : 0;

      const count = await prisma.agreement.count();
      const code = formatCode("AGR-2026", count);
      const now = new Date();
      const startDate = body.startDate ? new Date(body.startDate) : now;
      const endDate = body.endDate
        ? new Date(body.endDate)
        : new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

      const agreement = await prisma.agreement.create({
        data: {
          code,
          title,
          clientId,
          dealId,
          contractValue,
          estimatedDeliveryCost,
          expectedMarginPct,
          status: "ACTIVE",
          activatedAt: now,
          startDate,
          endDate,
          termsSummary,
        },
      });

      const createdMilestones = [];
      for (let idx = 0; idx < milestonesInput.length; idx++) {
        const m = milestonesInput[idx];
        const ms = await prisma.deliveryMilestone.create({
          data: {
            title: String(m.title ?? `Milestone ${idx + 1}`).trim(),
            description: String(m.description ?? "").trim(),
            agreementId: agreement.id,
            clientId,
            responsibleEmployeeId: String(m.responsibleEmployeeId),
            dueDate: m.dueDate
              ? new Date(m.dueDate)
              : new Date(now.getTime() + (idx + 1) * 14 * 24 * 60 * 60 * 1000),
            acceptanceCriteria: String(
              m.acceptanceCriteria ?? "Customer acceptance sign-off."
            ).trim(),
            status: "IN_PROGRESS",
            orderIndex: idx + 1,
          },
        });
        createdMilestones.push(ms);

        await prisma.task.create({
          data: {
            title: `Deliver: ${ms.title}`,
            description: `${ms.description} — Criteria: ${ms.acceptanceCriteria}`,
            clientId,
            milestoneId: ms.id,
            assigneeId: ms.responsibleEmployeeId,
            status: "TODO",
            priority: "HIGH",
            dueDate: ms.dueDate,
          },
        });
      }

      for (let idx = 0; idx < billingInput.length; idx++) {
        const b = billingInput[idx];
        const triggerType =
          b.triggerType === "ON_ACTIVATION"
            ? "ON_ACTIVATION"
            : "ON_MILESTONE_ACCEPTANCE";
        const milestoneIndex =
          b.milestoneIndex !== undefined &&
          b.milestoneIndex !== null &&
          b.milestoneIndex !== ""
            ? Number(b.milestoneIndex)
            : createdMilestones.length - 1;
        const linkedMilestone =
          triggerType === "ON_MILESTONE_ACCEPTANCE"
            ? createdMilestones[milestoneIndex] ??
              createdMilestones[createdMilestones.length - 1]
            : null;

        await prisma.billingCondition.create({
          data: {
            agreementId: agreement.id,
            title: String(b.title ?? `Billing Tranche ${idx + 1}`).trim(),
            amount: Math.round(Number(b.amount ?? 0)),
            triggerType,
            milestoneId: linkedMilestone?.id ?? null,
            orderIndex: idx + 1,
          },
        });
      }

      await prisma.client.update({
        where: { id: clientId },
        data: { status: "ACTIVE" },
      });

      await prisma.activityLog.create({
        data: {
          clientId,
          dealId,
          actorRole,
          actorName,
          actionType: "AGREEMENT_ACTIVATED",
          title: `Activated agreement ${code}: ${title}`,
          detail: `₹${contractValue.toLocaleString("en-IN")} contract · ${createdMilestones.length} delivery milestones & actionable tasks created.`,
        },
      });

      res.status(201).json({ agreement });
    } catch (err) {
      next(err);
    }
  });

  // 6. Delivery, Milestones, Tasks & Handoffs
  app.get("/api/milestones", async (_req, res, next) => {
    try {
      const [milestones, tasks, handoffs, employees] = await Promise.all([
        prisma.deliveryMilestone.findMany({
          orderBy: [{ status: "asc" }, { dueDate: "asc" }],
          include: {
            client: { select: { id: true, name: true, primaryContactName: true } },
            agreement: {
              select: { id: true, code: true, title: true, contractValue: true },
            },
            responsibleEmployee: true,
            tasks: { orderBy: { createdAt: "asc" }, include: { assignee: true } },
            billingConditions: {
              include: { invoice: { select: { id: true, invoiceNumber: true } } },
            },
            handoffs: {
              where: { status: "PENDING" },
              include: { fromEmployee: true, toEmployee: true },
            },
          },
        }),
        prisma.task.findMany({
          orderBy: [{ isCorrective: "desc" }, { createdAt: "desc" }],
          include: {
            client: { select: { id: true, name: true } },
            milestone: { select: { id: true, title: true, status: true } },
            assignee: true,
            handoffs: {
              where: { status: "PENDING" },
              include: { fromEmployee: true, toEmployee: true },
            },
          },
        }),
        prisma.ownershipHandoff.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            fromEmployee: true,
            toEmployee: true,
            milestone: {
              select: {
                id: true,
                title: true,
                client: { select: { id: true, name: true } },
              },
            },
            task: {
              select: {
                id: true,
                title: true,
                client: { select: { id: true, name: true } },
              },
            },
          },
        }),
        prisma.employee.findMany({ orderBy: { name: "asc" } }),
      ]);
      res.json({ milestones, tasks, handoffs, employees });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/milestones/:id/submit", async (req, res, next) => {
    try {
      const { id } = req.params;
      const milestone = await prisma.deliveryMilestone.findUnique({
        where: { id },
        include: { client: true, responsibleEmployee: true, tasks: true },
      });
      if (!milestone) return res.status(404).json({ error: "Milestone not found" });

      if (milestone.status === "ACCEPTED") {
        return res
          .status(422)
          .json({ error: "This milestone has already been accepted." });
      }
      if (milestone.status === "SUBMITTED") {
        return res.status(422).json({
          error: "This milestone is already submitted and awaiting customer review.",
        });
      }

      const body = req.body || {};
      const submissionNotes = String(body.submissionNotes ?? "").trim();
      const resolveCorrectiveTasks = Boolean(body.resolveCorrectiveTasks);
      const actorRole = String(body.actorRole ?? "Delivery");
      const actorName = String(
        body.actorName ?? milestone.responsibleEmployee.name
      );

      if (!submissionNotes) {
        return res.status(400).json({
          error:
            "Please provide delivery summary / verification notes before submitting.",
        });
      }

      const openCorrective = milestone.tasks.filter(
        (t) => t.isCorrective && t.status !== "DONE"
      );
      if (openCorrective.length > 0 && !resolveCorrectiveTasks) {
        return res.status(422).json({
          error: `Complete the ${openCorrective.length} open corrective task(s) before resubmitting for customer review.`,
        });
      }
      if (openCorrective.length > 0 && resolveCorrectiveTasks) {
        await prisma.task.updateMany({
          where: {
            milestoneId: milestone.id,
            isCorrective: true,
            status: { not: "DONE" },
          },
          data: { status: "DONE" },
        });
      }

      const isResubmission =
        milestone.status === "REJECTED" || milestone.submissionCount > 0;
      const nextCount = milestone.submissionCount + 1;

      const updated = await prisma.deliveryMilestone.update({
        where: { id: milestone.id },
        data: {
          status: "SUBMITTED",
          submissionNotes,
          submittedAt: new Date(),
          submissionCount: nextCount,
        },
        include: {
          client: true,
          responsibleEmployee: true,
          billingConditions: true,
        },
      });

      await prisma.activityLog.create({
        data: {
          clientId: milestone.clientId,
          actorRole,
          actorName,
          actionType: isResubmission
            ? "MILESTONE_RESUBMITTED"
            : "MILESTONE_SUBMITTED",
          title: isResubmission
            ? `Resubmitted "${milestone.title}" (Attempt #${nextCount})`
            : `Submitted "${milestone.title}" for customer acceptance`,
          detail: submissionNotes,
        },
      });

      res.json({ milestone: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/milestones/:id/review", async (req, res, next) => {
    try {
      const { id } = req.params;
      const milestone = await prisma.deliveryMilestone.findUnique({
        where: { id },
        include: {
          client: true,
          responsibleEmployee: true,
          billingConditions: { include: { invoice: true } },
        },
      });
      if (!milestone) return res.status(404).json({ error: "Milestone not found" });
      if (milestone.status !== "SUBMITTED") {
        return res.status(422).json({
          error:
            "Only milestones currently SUBMITTED for review can be accepted or rejected.",
        });
      }

      const body = req.body || {};
      const decision = String(body.decision ?? "").toUpperCase();
      const reason = String(body.reason ?? "").trim();
      const actorRole = String(body.actorRole ?? "Customer");
      const actorName = String(
        body.actorName ?? milestone.client.primaryContactName
      );

      if (decision !== "ACCEPT" && decision !== "REJECT") {
        return res
          .status(400)
          .json({ error: 'Decision must be "ACCEPT" or "REJECT".' });
      }

      if (decision === "REJECT") {
        if (!reason) {
          return res.status(400).json({
            error:
              "A rejection reason is required when rejecting a delivery milestone.",
          });
        }

        const now = new Date();
        const updated = await prisma.deliveryMilestone.update({
          where: { id: milestone.id },
          data: {
            status: "REJECTED",
            rejectionReason: reason,
            rejectedAt: now,
          },
          include: { billingConditions: { include: { invoice: true } } },
        });

        const correctiveTask = await prisma.task.create({
          data: {
            title: `Corrective: Fix "${milestone.title}"`,
            description: `Customer rejection reason: ${reason}`,
            clientId: milestone.clientId,
            milestoneId: milestone.id,
            assigneeId: milestone.responsibleEmployeeId,
            status: "TODO",
            priority: "URGENT",
            dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
            isCorrective: true,
          },
        });

        const affectedBilling = milestone.billingConditions.filter(
          (bc) => bc.invoice === null
        );
        const atRiskAmount = affectedBilling.reduce((s, b) => s + b.amount, 0);

        if (atRiskAmount > 0) {
          await prisma.client.update({
            where: { id: milestone.clientId },
            data: { status: "AT_RISK" },
          });
        }

        await prisma.activityLog.create({
          data: {
            clientId: milestone.clientId,
            actorRole,
            actorName,
            actionType: "MILESTONE_REJECTED",
            title:
              atRiskAmount > 0
                ? `Customer rejected "${milestone.title}" — ₹${atRiskAmount.toLocaleString("en-IN")} placed at risk`
                : `Customer rejected "${milestone.title}"`,
            detail: `Reason: ${reason}. Corrective task assigned to ${milestone.responsibleEmployee.name}.`,
          },
        });

        return res.json({
          milestone: updated,
          correctiveTask,
          affectedBilling,
          atRiskAmount,
        });
      }

      const updated = await prisma.deliveryMilestone.update({
        where: { id: milestone.id },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
        include: { billingConditions: { include: { invoice: true } } },
      });

      const otherRejected = await prisma.deliveryMilestone.count({
        where: { clientId: milestone.clientId, status: "REJECTED" },
      });
      if (otherRejected === 0) {
        await prisma.client.update({
          where: { id: milestone.clientId },
          data: { status: "ACTIVE" },
        });
      }

      const unlockedBilling = milestone.billingConditions.filter(
        (bc) => bc.invoice === null
      );
      const unlockedAmount = unlockedBilling.reduce((s, b) => s + b.amount, 0);

      await prisma.activityLog.create({
        data: {
          clientId: milestone.clientId,
          actorRole,
          actorName,
          actionType: "MILESTONE_ACCEPTED",
          title: `Customer accepted "${milestone.title}"`,
          detail:
            unlockedAmount > 0
              ? `Unlocked ₹${unlockedAmount.toLocaleString("en-IN")} billing milestone for invoice generation.`
              : "Delivery milestone verified and closed.",
        },
      });

      res.json({ milestone: updated, unlockedBilling, unlockedAmount });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/tasks", async (req, res, next) => {
    try {
      const body = req.body || {};
      const title = String(body.title ?? "").trim();
      const clientId = String(body.clientId ?? "").trim();
      const assigneeId = String(body.assigneeId ?? "").trim();
      const milestoneId = body.milestoneId ? String(body.milestoneId) : null;
      const description = body.description
        ? String(body.description).trim()
        : null;
      const priority = String(body.priority ?? "MEDIUM");
      const isFollowUp = Boolean(body.isFollowUp);
      const dueDate = body.dueDate ? new Date(body.dueDate) : null;
      const actorRole = String(body.actorRole ?? "Delivery");
      const actorName = String(body.actorName ?? "Priya Nair");

      if (!title || !clientId || !assigneeId) {
        return res
          .status(400)
          .json({ error: "Title, client, and assignee are required." });
      }

      const task = await prisma.task.create({
        data: {
          title,
          description,
          clientId,
          milestoneId,
          assigneeId,
          priority,
          isFollowUp,
          dueDate,
          status: "TODO",
        },
        include: { assignee: true, client: { select: { id: true, name: true } } },
      });

      await prisma.activityLog.create({
        data: {
          clientId,
          actorRole,
          actorName,
          actionType: isFollowUp ? "FOLLOWUP_CREATED" : "TASK_CREATED",
          title: `${isFollowUp ? "Follow-up" : "Task"} created: ${task.title}`,
          detail: `Assigned to ${task.assignee.name} (${priority} priority).`,
        },
      });

      res.status(201).json({ task });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/tasks/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.task.findUnique({
        where: { id },
        include: { assignee: true },
      });
      if (!existing) return res.status(404).json({ error: "Task not found" });

      const body = req.body || {};
      const allowedStatuses = ["TODO", "IN_PROGRESS", "DONE"];
      if (body.status && !allowedStatuses.includes(body.status)) {
        return res.status(400).json({ error: "Invalid task status." });
      }

      const updated = await prisma.task.update({
        where: { id },
        data: {
          status: body.status ?? existing.status,
          priority: body.priority ?? existing.priority,
          title: body.title ?? existing.title,
        },
        include: {
          assignee: true,
          milestone: { select: { id: true, title: true } },
        },
      });

      if (body.status && body.status !== existing.status) {
        await prisma.activityLog.create({
          data: {
            clientId: existing.clientId,
            actorRole: String(body.actorRole ?? "Delivery"),
            actorName: String(body.actorName ?? existing.assignee.name),
            actionType: "TASK_UPDATED",
            title: `Task "${updated.title}" marked ${updated.status}`,
            detail: updated.isCorrective ? "Corrective task update." : undefined,
          },
        });
      }

      res.json({ task: updated });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/handoffs", async (_req, res, next) => {
    try {
      const handoffs = await prisma.ownershipHandoff.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          fromEmployee: true,
          toEmployee: true,
          milestone: {
            select: {
              id: true,
              title: true,
              client: { select: { id: true, name: true } },
            },
          },
          task: {
            select: {
              id: true,
              title: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
      });
      res.json({ handoffs });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/handoffs", async (req, res, next) => {
    try {
      const body = req.body || {};
      const entityType = String(body.entityType ?? "").toUpperCase();
      const milestoneId = body.milestoneId ? String(body.milestoneId) : null;
      const taskId = body.taskId ? String(body.taskId) : null;
      const toEmployeeId = String(body.toEmployeeId ?? "").trim();
      const reason = String(body.reason ?? "").trim();
      const actorRole = String(body.actorRole ?? "Delivery");

      if (!toEmployeeId || !reason) {
        return res
          .status(400)
          .json({ error: "Receiving employee and handoff reason are required." });
      }
      if (entityType !== "MILESTONE" && entityType !== "TASK") {
        return res
          .status(400)
          .json({ error: 'entityType must be "MILESTONE" or "TASK".' });
      }

      let fromEmployeeId = "";
      let clientId = "";
      let itemTitle = "";

      if (entityType === "MILESTONE") {
        if (!milestoneId) {
          return res.status(400).json({ error: "milestoneId is required." });
        }
        const ms = await prisma.deliveryMilestone.findUnique({
          where: { id: milestoneId },
        });
        if (!ms) return res.status(404).json({ error: "Milestone not found" });
        fromEmployeeId = ms.responsibleEmployeeId;
        clientId = ms.clientId;
        itemTitle = ms.title;
      } else {
        if (!taskId) {
          return res.status(400).json({ error: "taskId is required." });
        }
        const task = await prisma.task.findUnique({ where: { id: taskId } });
        if (!task) return res.status(404).json({ error: "Task not found" });
        fromEmployeeId = task.assigneeId;
        clientId = task.clientId;
        itemTitle = task.title;
      }

      if (fromEmployeeId === toEmployeeId) {
        return res
          .status(422)
          .json({ error: "The selected employee already owns this work item." });
      }

      const [fromEmp, toEmp] = await Promise.all([
        prisma.employee.findUnique({ where: { id: fromEmployeeId } }),
        prisma.employee.findUnique({ where: { id: toEmployeeId } }),
      ]);
      if (!fromEmp || !toEmp) {
        return res.status(404).json({ error: "Employee not found" });
      }

      const handoff = await prisma.ownershipHandoff.create({
        data: {
          entityType,
          milestoneId: entityType === "MILESTONE" ? milestoneId : null,
          taskId: entityType === "TASK" ? taskId : null,
          fromEmployeeId,
          toEmployeeId,
          reason,
          status: "PENDING",
        },
        include: { fromEmployee: true, toEmployee: true },
      });

      await prisma.activityLog.create({
        data: {
          clientId,
          actorRole,
          actorName: fromEmp.name,
          actionType: "HANDOFF_REQUESTED",
          title: `Handoff requested for "${itemTitle}"`,
          detail: `${fromEmp.name} → ${toEmp.name}. Ownership remains with ${fromEmp.name} until accepted.`,
        },
      });

      res.status(201).json({ handoff });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/handoffs/:id/respond", async (req, res, next) => {
    try {
      const { id } = req.params;
      const handoff = await prisma.ownershipHandoff.findUnique({
        where: { id },
        include: {
          fromEmployee: true,
          toEmployee: true,
          milestone: true,
          task: true,
        },
      });
      if (!handoff) {
        return res.status(404).json({ error: "Handoff request not found" });
      }
      if (handoff.status !== "PENDING") {
        return res
          .status(422)
          .json({ error: "This handoff request has already been resolved." });
      }

      const decision = String(req.body?.decision ?? "").toUpperCase();
      if (decision !== "ACCEPT" && decision !== "DECLINE") {
        return res
          .status(400)
          .json({ error: 'decision must be "ACCEPT" or "DECLINE".' });
      }

      const clientId =
        handoff.milestone?.clientId ?? handoff.task?.clientId ?? null;
      const itemTitle =
        handoff.milestone?.title ?? handoff.task?.title ?? "Work item";

      if (decision === "ACCEPT") {
        if (handoff.entityType === "MILESTONE" && handoff.milestoneId) {
          await prisma.deliveryMilestone.update({
            where: { id: handoff.milestoneId },
            data: { responsibleEmployeeId: handoff.toEmployeeId },
          });
        } else if (handoff.entityType === "TASK" && handoff.taskId) {
          await prisma.task.update({
            where: { id: handoff.taskId },
            data: { assigneeId: handoff.toEmployeeId },
          });
        }
      }

      const updated = await prisma.ownershipHandoff.update({
        where: { id: handoff.id },
        data: {
          status: decision === "ACCEPT" ? "ACCEPTED" : "DECLINED",
          respondedAt: new Date(),
        },
        include: { fromEmployee: true, toEmployee: true },
      });

      await prisma.activityLog.create({
        data: {
          clientId,
          actorRole: "Delivery",
          actorName: handoff.toEmployee.name,
          actionType:
            decision === "ACCEPT" ? "HANDOFF_ACCEPTED" : "HANDOFF_DECLINED",
          title:
            decision === "ACCEPT"
              ? `${handoff.toEmployee.name} accepted ownership of "${itemTitle}"`
              : `${handoff.toEmployee.name} declined handoff of "${itemTitle}"`,
          detail:
            decision === "ACCEPT"
              ? `Transferred from ${handoff.fromEmployee.name} to ${handoff.toEmployee.name}.`
              : `Ownership remains with ${handoff.fromEmployee.name}.`,
        },
      });

      res.json({ handoff: updated });
    } catch (err) {
      next(err);
    }
  });

  // 7. Finance & Invoices
  app.get("/api/finance", async (_req, res, next) => {
    try {
      const [billingConditions, invoices, employees] = await Promise.all([
        prisma.billingCondition.findMany({
          orderBy: [{ agreementId: "asc" }, { orderIndex: "asc" }],
          include: {
            agreement: {
              include: { client: { select: { id: true, name: true } } },
            },
            milestone: {
              select: {
                id: true,
                title: true,
                status: true,
                dueDate: true,
                rejectionReason: true,
              },
            },
            invoice: {
              select: {
                id: true,
                invoiceNumber: true,
                status: true,
                amount: true,
                paidAmount: true,
              },
            },
          },
        }),
        prisma.invoice.findMany({
          orderBy: { issuedAt: "desc" },
          include: {
            client: { select: { id: true, name: true } },
            agreement: { select: { id: true, code: true, title: true } },
            billingCondition: {
              select: { id: true, title: true, triggerType: true },
            },
            payments: {
              orderBy: { paidAt: "desc" },
              include: { recordedBy: { select: { id: true, name: true } } },
            },
          },
        }),
        prisma.employee.findMany({ orderBy: { name: "asc" } }),
      ]);

      const conditionsWithEligibility = billingConditions.map((bc) => ({
        ...bc,
        eligibility: evaluateBillingConditionEligibility(bc),
      }));
      const { totalAtRisk: revenueAtRisk, items: revenueAtRiskItems } =
        computeRevenueAtRisk(billingConditions);

      const totalInvoiced = invoices.reduce((s, i) => s + i.amount, 0);
      const totalCollected = invoices.reduce((s, i) => s + i.paidAmount, 0);
      const totalOutstanding = invoices.reduce(
        (s, i) => s + Math.max(0, i.amount - i.paidAmount),
        0
      );
      const eligibleUnbilled = conditionsWithEligibility
        .filter((c) => c.eligibility.eligible)
        .reduce((s, c) => s + c.amount, 0);

      const clientMap = new Map();
      for (const bc of conditionsWithEligibility) {
        const cid = bc.agreement.client.id;
        if (!clientMap.has(cid)) {
          clientMap.set(cid, {
            clientName: bc.agreement.client.name,
            contracted: 0,
            collected: 0,
            outstanding: 0,
            atRisk: 0,
          });
        }
        clientMap.get(cid).contracted += bc.amount;
      }
      for (const inv of invoices) {
        const cid = inv.client.id;
        if (!clientMap.has(cid)) {
          clientMap.set(cid, {
            clientName: inv.client.name,
            contracted: 0,
            collected: 0,
            outstanding: 0,
            atRisk: 0,
          });
        }
        const entry = clientMap.get(cid);
        entry.collected += inv.paidAmount;
        entry.outstanding += Math.max(0, inv.amount - inv.paidAmount);
      }
      for (const risk of revenueAtRiskItems) {
        const entry = clientMap.get(risk.clientId);
        if (entry) entry.atRisk += risk.amount;
      }

      const collectionMix = [
        { name: "Collected", value: totalCollected, color: "#10b981" },
        { name: "Outstanding", value: totalOutstanding, color: "#f59e0b" },
        { name: "Eligible Unbilled", value: eligibleUnbilled, color: "#0ea5e9" },
        { name: "At Risk", value: revenueAtRisk, color: "#e11d48" },
      ].filter((item) => item.value > 0);

      res.json({
        billingConditions: conditionsWithEligibility,
        invoices,
        revenueAtRisk,
        revenueAtRiskItems,
        clientFinancials: Array.from(clientMap.values()),
        collectionMix,
        summary: {
          totalInvoiced,
          totalCollected,
          totalOutstanding,
          revenueAtRisk,
        },
        employees,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/invoices", async (req, res, next) => {
    try {
      const body = req.body || {};
      const billingConditionId = String(body.billingConditionId ?? "").trim();
      const notes = body.notes ? String(body.notes).trim() : null;
      const actorRole = String(body.actorRole ?? "Finance");
      const actorName = String(body.actorName ?? "Rohan Kulkarni");

      if (!billingConditionId) {
        return res
          .status(400)
          .json({ error: "billingConditionId is required." });
      }

      const bc = await prisma.billingCondition.findUnique({
        where: { id: billingConditionId },
        include: {
          agreement: {
            include: { client: { select: { id: true, name: true } } },
          },
          milestone: {
            select: {
              id: true,
              title: true,
              status: true,
              dueDate: true,
              rejectionReason: true,
            },
          },
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              amount: true,
              paidAmount: true,
            },
          },
        },
      });
      if (!bc) {
        return res.status(404).json({ error: "Billing condition not found" });
      }

      const eligibility = evaluateBillingConditionEligibility(bc);
      if (!eligibility.eligible) {
        return res.status(422).json({
          error: eligibility.reason,
          code: "INVOICE_BLOCKED",
          state: eligibility.state,
        });
      }

      const count = await prisma.invoice.count();
      const invoiceNumber = formatCode("INV-2026", count);
      const now = new Date();
      const dueDate = body.dueDate
        ? new Date(body.dueDate)
        : new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

      const invoice = await prisma.invoice.create({
        data: {
          invoiceNumber,
          clientId: bc.agreement.clientId,
          agreementId: bc.agreementId,
          billingConditionId: bc.id,
          amount: bc.amount,
          paidAmount: 0,
          status: "UNPAID",
          issuedAt: now,
          dueDate,
          notes: notes ?? `Generated for ${bc.title} (${bc.agreement.code})`,
        },
        include: {
          client: { select: { id: true, name: true } },
          agreement: { select: { id: true, code: true, title: true } },
          billingCondition: true,
          payments: true,
        },
      });

      await prisma.activityLog.create({
        data: {
          clientId: bc.agreement.clientId,
          actorRole,
          actorName,
          actionType: "INVOICE_CREATED",
          title: `Generated invoice ${invoiceNumber} (₹${bc.amount.toLocaleString("en-IN")})`,
          detail: `Billing milestone: ${bc.title}.`,
        },
      });

      res.status(201).json({ invoice });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/invoices/:id/payments", async (req, res, next) => {
    try {
      const { id } = req.params;
      const invoice = await prisma.invoice.findUnique({
        where: { id },
        include: { client: true },
      });
      if (!invoice) return res.status(404).json({ error: "Invoice not found" });

      const remaining = invoice.amount - invoice.paidAmount;
      if (remaining <= 0 || invoice.status === "PAID") {
        return res
          .status(422)
          .json({ error: "This invoice is already paid in full." });
      }

      const body = req.body || {};
      const amount = Math.round(Number(body.amount ?? remaining));
      const method = String(body.method ?? "Bank Transfer (NEFT)").trim();
      const reference = body.reference ? String(body.reference).trim() : null;
      const notes = body.notes ? String(body.notes).trim() : null;
      const actorRole = String(body.actorRole ?? "Finance");
      const actorName = String(body.actorName ?? "Rohan Kulkarni");

      if (!Number.isFinite(amount) || amount <= 0) {
        return res
          .status(400)
          .json({ error: "Payment amount must be greater than zero." });
      }
      if (amount > remaining) {
        return res.status(422).json({
          error: `Payment (₹${amount.toLocaleString("en-IN")}) exceeds remaining balance (₹${remaining.toLocaleString("en-IN")}).`,
        });
      }

      let recordedById = body.recordedById ? String(body.recordedById) : "";
      if (!recordedById) {
        const finEmp = await prisma.employee.findFirst({
          where: { role: "FINANCE" },
        });
        if (!finEmp) {
          return res.status(400).json({ error: "No finance employee found." });
        }
        recordedById = finEmp.id;
      }

      const payment = await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          method,
          reference,
          recordedById,
          notes,
        },
        include: { recordedBy: true },
      });

      const newPaid = invoice.paidAmount + amount;
      const newStatus = newPaid >= invoice.amount ? "PAID" : "PARTIALLY_PAID";

      const updatedInvoice = await prisma.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount: newPaid, status: newStatus },
        include: {
          client: { select: { id: true, name: true } },
          payments: {
            orderBy: { paidAt: "desc" },
            include: { recordedBy: true },
          },
        },
      });

      await prisma.activityLog.create({
        data: {
          clientId: invoice.clientId,
          actorRole,
          actorName,
          actionType: "PAYMENT_RECORDED",
          title: `Recorded ₹${amount.toLocaleString("en-IN")} payment on ${invoice.invoiceNumber}`,
          detail: `${method}${reference ? ` · Ref: ${reference}` : ""} · Status: ${newStatus.replace("_", " ")}.`,
        },
      });

      res.status(201).json({ invoice: updatedInvoice, payment });
    } catch (err) {
      next(err);
    }
  });

  // 8. Support, Commitments & Renewals
  app.get("/api/support", async (_req, res, next) => {
    try {
      const [
        tickets,
        followUps,
        commitments,
        renewals,
        activities,
        clients,
        employees,
      ] = await Promise.all([
        prisma.supportTicket.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            client: { select: { id: true, name: true } },
            assignee: true,
          },
        }),
        prisma.task.findMany({
          where: { isFollowUp: true },
          orderBy: { dueDate: "asc" },
          include: {
            client: { select: { id: true, name: true } },
            assignee: true,
          },
        }),
        prisma.commitment.findMany({
          orderBy: { dueDate: "asc" },
          include: { client: { select: { id: true, name: true } }, owner: true },
        }),
        prisma.renewalReminder.findMany({
          orderBy: { renewalDate: "asc" },
          include: {
            client: { select: { id: true, name: true } },
            agreement: { select: { id: true, code: true, title: true } },
            owner: true,
          },
        }),
        prisma.activityLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
          include: { client: { select: { id: true, name: true } } },
        }),
        prisma.client.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
        prisma.employee.findMany({ orderBy: { name: "asc" } }),
      ]);
      res.json({
        tickets,
        followUps,
        commitments,
        renewals,
        activities,
        clients,
        employees,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/support", async (req, res, next) => {
    try {
      const body = req.body || {};
      const kind = String(body.kind ?? "").toUpperCase();
      const clientId = String(body.clientId ?? "").trim();
      const actorRole = String(body.actorRole ?? "Delivery");
      const actorName = String(body.actorName ?? "Priya Nair");
      if (!clientId) return res.status(400).json({ error: "Client is required." });

      if (kind === "TICKET") {
        const title = String(body.title ?? "").trim();
        const description = String(body.description ?? "").trim();
        const priority = String(body.priority ?? "MEDIUM");
        const assigneeId = String(body.assigneeId ?? "").trim();
        const dueDate = body.dueDate ? new Date(body.dueDate) : null;
        if (!title || !assigneeId) {
          return res
            .status(400)
            .json({ error: "Ticket title and assignee are required." });
        }
        const count = await prisma.supportTicket.count();
        const ticketNumber = formatCode("TKT", 100 + count);
        const ticket = await prisma.supportTicket.create({
          data: {
            ticketNumber,
            clientId,
            title,
            description: description || title,
            priority,
            status: "OPEN",
            assigneeId,
            dueDate,
          },
          include: {
            client: { select: { id: true, name: true } },
            assignee: true,
          },
        });
        await prisma.activityLog.create({
          data: {
            clientId,
            actorRole,
            actorName,
            actionType: "TICKET_CREATED",
            title: `Opened support ticket ${ticketNumber}: ${title}`,
            detail: `${priority} priority · Assigned to ${ticket.assignee.name}.`,
          },
        });
        return res.status(201).json({ ticket });
      }

      if (kind === "COMMITMENT") {
        const title = String(body.title ?? "").trim();
        const description = body.description
          ? String(body.description).trim()
          : null;
        const committedBy = String(body.committedBy ?? actorName).trim();
        const ownerId = String(body.ownerId ?? "").trim();
        const dueDate = body.dueDate
          ? new Date(body.dueDate)
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        if (!title || !ownerId) {
          return res
            .status(400)
            .json({ error: "Commitment title and owner are required." });
        }
        const commitment = await prisma.commitment.create({
          data: {
            clientId,
            title,
            description,
            committedBy,
            ownerId,
            dueDate,
            status: "OPEN",
          },
          include: { owner: true, client: { select: { id: true, name: true } } },
        });
        await prisma.activityLog.create({
          data: {
            clientId,
            actorRole,
            actorName,
            actionType: "COMMITMENT_LOGGED",
            title: `Recorded customer commitment: ${title}`,
            detail: `Owner: ${commitment.owner.name} · Committed by ${committedBy}.`,
          },
        });
        return res.status(201).json({ commitment });
      }

      if (kind === "RENEWAL") {
        const renewalDate = body.renewalDate
          ? new Date(body.renewalDate)
          : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
        const estimatedValue = Math.round(Number(body.estimatedValue ?? 0));
        const ownerId = String(body.ownerId ?? "").trim();
        const notes = body.notes ? String(body.notes).trim() : null;
        if (!ownerId || estimatedValue <= 0) {
          return res.status(400).json({
            error: "Owner and positive estimated renewal value are required.",
          });
        }
        const renewal = await prisma.renewalReminder.create({
          data: {
            clientId,
            renewalDate,
            estimatedValue,
            ownerId,
            status: "UPCOMING",
            notes,
          },
          include: { owner: true, client: { select: { id: true, name: true } } },
        });
        await prisma.activityLog.create({
          data: {
            clientId,
            actorRole,
            actorName,
            actionType: "RENEWAL_SCHEDULED",
            title: `Added renewal reminder (₹${estimatedValue.toLocaleString("en-IN")})`,
            detail: `Target renewal date: ${renewalDate.toLocaleDateString("en-IN")}.`,
          },
        });
        return res.status(201).json({ renewal });
      }

      res.status(400).json({
        error: 'kind must be "TICKET", "COMMITMENT", or "RENEWAL".',
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/support/tickets/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.supportTicket.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: "Ticket not found" });

      const body = req.body || {};
      const allowed = [
        "OPEN",
        "IN_PROGRESS",
        "WAITING_ON_CUSTOMER",
        "RESOLVED",
        "CLOSED",
      ];
      if (body.status && !allowed.includes(body.status)) {
        return res.status(400).json({ error: "Invalid ticket status." });
      }

      const updated = await prisma.supportTicket.update({
        where: { id },
        data: {
          status: body.status ?? existing.status,
          priority: body.priority ?? existing.priority,
          assigneeId: body.assigneeId ?? existing.assigneeId,
        },
        include: {
          client: { select: { id: true, name: true } },
          assignee: true,
        },
      });

      if (body.status && body.status !== existing.status) {
        await prisma.activityLog.create({
          data: {
            clientId: existing.clientId,
            actorRole: String(body.actorRole ?? "Delivery"),
            actorName: String(body.actorName ?? updated.assignee.name),
            actionType: "TICKET_UPDATED",
            title: `${updated.ticketNumber} status updated to ${updated.status}`,
            detail: updated.title,
          },
        });
      }

      res.json({ ticket: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/support/commitments/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.commitment.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: "Commitment not found" });
      }

      const body = req.body || {};
      const updated = await prisma.commitment.update({
        where: { id },
        data: { status: body.status ?? existing.status },
        include: { owner: true, client: { select: { id: true, name: true } } },
      });

      await prisma.activityLog.create({
        data: {
          clientId: existing.clientId,
          actorRole: String(body.actorRole ?? "Delivery"),
          actorName: String(body.actorName ?? updated.owner.name),
          actionType: "COMMITMENT_UPDATED",
          title: `Commitment "${updated.title}" marked ${updated.status}`,
        },
      });

      res.json({ commitment: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/support/renewals/:id", async (req, res, next) => {
    try {
      const { id } = req.params;
      const existing = await prisma.renewalReminder.findUnique({
        where: { id },
      });
      if (!existing) {
        return res.status(404).json({ error: "Renewal reminder not found" });
      }

      const body = req.body || {};
      const updated = await prisma.renewalReminder.update({
        where: { id },
        data: { status: body.status ?? existing.status },
        include: { owner: true, client: { select: { id: true, name: true } } },
      });

      await prisma.activityLog.create({
        data: {
          clientId: existing.clientId,
          actorRole: String(body.actorRole ?? "Sales"),
          actorName: String(body.actorName ?? updated.owner.name),
          actionType: "RENEWAL_UPDATED",
          title: `Renewal reminder status updated to ${updated.status}`,
        },
      });

      res.json({ renewal: updated });
    } catch (err) {
      next(err);
    }
  });

  // 9. Customer Portal
  app.get("/api/portal", async (_req, res, next) => {
    try {
      const clients = await prisma.client.findMany({
        orderBy: { name: "asc" },
        include: {
          agreements: {
            include: {
              milestones: {
                orderBy: { orderIndex: "asc" },
                include: {
                  responsibleEmployee: { select: { name: true, title: true } },
                  billingConditions: {
                    include: {
                      invoice: {
                        select: { id: true, invoiceNumber: true, status: true },
                      },
                    },
                  },
                  tasks: {
                    where: { isCorrective: true },
                    orderBy: { createdAt: "desc" },
                  },
                },
              },
              billingConditions: {
                orderBy: { orderIndex: "asc" },
                include: { invoice: true },
              },
            },
          },
          invoices: { orderBy: { issuedAt: "desc" } },
        },
      });
      res.json({ clients });
    } catch (err) {
      next(err);
    }
  });

  // Serve Vite production bundle when requested
  if (serveStatic && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error("[ClientOS Express Error]", err);
    res.status(500).json({ error: err?.message || "Unexpected server error" });
  });

  return app;
}
