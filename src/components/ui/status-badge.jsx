import React from "react";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CircleDot,
  ShieldAlert,
  XCircle,
} from "lucide-react";

const STATUS_MAP = {
  NEW: { label: "New", variant: "info", icon: "dot" },
  CONTACTED: { label: "Contacted", variant: "neutral", icon: "clock" },
  QUALIFIED: { label: "Qualified", variant: "success", icon: "check" },
  DISQUALIFIED: { label: "Disqualified", variant: "danger", icon: "x" },
  CONVERTED: { label: "Converted", variant: "default", icon: "check" },
  DISCOVERY: { label: "Discovery", variant: "info", icon: "dot" },
  PROPOSAL: { label: "Proposal", variant: "neutral", icon: "clock" },
  NEGOTIATION: { label: "Negotiation", variant: "warning", icon: "clock" },
  WON: { label: "Won", variant: "success", icon: "check" },
  LOST: { label: "Lost", variant: "danger", icon: "x" },
  PENDING: { label: "Pending", variant: "warning", icon: "clock" },
  APPROVED: { label: "Feasible", variant: "success", icon: "check" },
  REJECTED: { label: "Rejected", variant: "danger", icon: "x" },
  SUFFICIENT: { label: "Sufficient", variant: "success", icon: "check" },
  INSUFFICIENT: { label: "Insufficient", variant: "danger", icon: "shield" },
  NOT_CHECKED: { label: "Unchecked", variant: "neutral", icon: "dot" },
  ONBOARDING: { label: "Onboarding", variant: "info", icon: "dot" },
  ACTIVE: { label: "Active", variant: "success", icon: "check" },
  AT_RISK: { label: "At Risk", variant: "danger", icon: "alert" },
  COMPLETED: { label: "Completed", variant: "neutral", icon: "check" },
  DRAFT: { label: "Draft", variant: "neutral", icon: "dot" },
  IN_PROGRESS: { label: "In Progress", variant: "info", icon: "clock" },
  SUBMITTED: { label: "Pending Review", variant: "warning", icon: "clock" },
  ACCEPTED: { label: "Accepted", variant: "success", icon: "check" },
  TODO: { label: "To Do", variant: "neutral", icon: "dot" },
  DONE: { label: "Done", variant: "success", icon: "check" },
  ELIGIBLE: { label: "Eligible", variant: "success", icon: "check" },
  BLOCKED: { label: "Blocked", variant: "danger", icon: "shield" },
  INVOICED: { label: "Invoiced", variant: "info", icon: "check" },
  UNPAID: { label: "Unpaid", variant: "warning", icon: "clock" },
  PARTIALLY_PAID: { label: "Partial", variant: "info", icon: "clock" },
  PAID: { label: "Paid", variant: "success", icon: "check" },
  OPEN: { label: "Open", variant: "warning", icon: "dot" },
  WAITING_ON_CUSTOMER: { label: "Waiting Customer", variant: "info", icon: "clock" },
  RESOLVED: { label: "Resolved", variant: "success", icon: "check" },
  CLOSED: { label: "Closed", variant: "neutral", icon: "check" },
  FULFILLED: { label: "Fulfilled", variant: "success", icon: "check" },
  UPCOMING: { label: "Upcoming", variant: "info", icon: "clock" },
  IN_DISCUSSION: { label: "In Discussion", variant: "warning", icon: "clock" },
  RENEWED: { label: "Renewed", variant: "success", icon: "check" },
  DECLINED: { label: "Declined", variant: "danger", icon: "x" },
  LOW: { label: "Low", variant: "neutral", icon: "dot" },
  MEDIUM: { label: "Medium", variant: "info", icon: "dot" },
  HIGH: { label: "High", variant: "warning", icon: "alert" },
  URGENT: { label: "Urgent", variant: "danger", icon: "alert" },
};

export function StatusBadge({ status, labelOverride }) {
  const cfg = STATUS_MAP[status] ?? {
    label: String(status).replaceAll("_", " "),
    variant: "neutral",
    icon: "dot",
  };

  const Icon =
    cfg.icon === "check"
      ? CheckCircle2
      : cfg.icon === "clock"
        ? Clock
        : cfg.icon === "alert"
          ? AlertTriangle
          : cfg.icon === "x"
            ? XCircle
            : cfg.icon === "shield"
              ? ShieldAlert
              : CircleDot;

  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{labelOverride ?? cfg.label}</span>
    </Badge>
  );
}
