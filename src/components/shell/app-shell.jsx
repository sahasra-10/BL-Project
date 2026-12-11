import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Kanban,
  Building2,
  ClipboardCheck,
  ReceiptIndianRupee,
  LifeBuoy,
  UserCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  RotateCcw,
  Menu,
  X,
  ListChecks,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { cn } from "@/lib/format";
import { useApp } from "@/components/providers/app-context";
import { DEMO_ROLES } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const NAV_GROUPS = [
  {
    label: "Command",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, roles: ["Sales", "Delivery", "Finance", "Customer"] },
    ],
  },
  {
    label: "Commercial & Delivery",
    items: [
      { to: "/pipeline", label: "Leads & Deals", icon: Kanban, roles: ["Sales", "Delivery", "Finance"] },
      { to: "/clients", label: "Clients & Contracts", icon: Building2, roles: ["Sales", "Delivery", "Finance"] },
      { to: "/delivery", label: "Delivery & Handoffs", icon: ClipboardCheck, roles: ["Sales", "Delivery", "Finance"] },
    ],
  },
  {
    label: "Revenue & Care",
    items: [
      { to: "/finance", label: "Finance & Billing", icon: ReceiptIndianRupee, roles: ["Sales", "Delivery", "Finance"] },
      { to: "/support", label: "Support & Renewals", icon: LifeBuoy, roles: ["Sales", "Delivery", "Finance"] },
    ],
  },
  {
    label: "External View",
    items: [
      { to: "/portal", label: "Customer Portal", icon: UserCheck, roles: ["Sales", "Delivery", "Finance", "Customer"] },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const JOURNEY_STEPS = [
  { num: 1, key: "step1LeadQualified", label: "Create & qualify Meridian Retail lead", to: "/pipeline", role: "Sales" },
  { num: 2, key: "step2ConvertedToDeal", label: "Convert qualified lead into a Deal", to: "/pipeline", role: "Sales" },
  { num: 3, key: "step3RejectedInfeasible", label: "Reject infeasible deal (capacity check)", to: "/pipeline", role: "Delivery" },
  { num: 4, key: "step4DealWon", label: "Revise requirements & approve Deal Won", to: "/pipeline", role: "Sales" },
  { num: 5, key: "step5AgreementCreated", label: "Create ₹2,00,000 agreement & milestones", to: "/clients", role: "Sales" },
  { num: 6, key: "step6FirstInvoiceGenerated", label: "Generate ₹80,000 activation invoice", to: "/finance", role: "Finance" },
  { num: 7, key: "step7WorkSubmitted", label: "Submit completed delivery milestone", to: "/delivery", role: "Delivery" },
  { num: 8, key: "step8CustomerRejected", label: "Customer rejects delivery with reason", to: "/portal", role: "Customer" },
  { num: 9, key: "step9RevenueAtRiskShown", label: "Dashboard shows ₹1,20,000 revenue at risk", to: "/", role: "Finance" },
  { num: 10, key: "step10SecondInvoiceBlocked", label: "Second invoice generation is blocked", to: "/finance", role: "Finance" },
  { num: 11, key: "step11Resubmitted", label: "Corrective task fixed & work resubmitted", to: "/delivery", role: "Delivery" },
  { num: 12, key: "step12CustomerAccepted", label: "Customer accepts resubmitted delivery", to: "/portal", role: "Customer" },
  { num: 13, key: "step13SecondInvoiceEligibleOrIssued", label: "Second invoice (₹1,20,000) becomes eligible", to: "/finance", role: "Finance" },
  { num: 14, key: "step14PaymentRecorded", label: "Record payment on second invoice", to: "/finance", role: "Finance" },
];

export function AppShell({ children }) {
  const { pathname } = useLocation();
  const {
    role,
    setRole,
    theme,
    setTheme,
    actorName,
    sidebarCollapsed,
    setSidebarCollapsed,
    journeyOpen,
    setJourneyOpen,
    resetDemo,
    resetting,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [journeyStatus, setJourneyStatus] = useState(null);

  const loadJourneyStatus = async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        const data = await res.json();
        setJourneyStatus(data.journeyStatus ?? null);
      }
    } catch {
      // ignore
    }
  };

  const openJourney = () => {
    setJourneyOpen(true);
    loadJourneyStatus();
  };

  const sidebarContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;
    return (
      <div className="flex h-full flex-col bg-card">
        <div
          className={cn(
            "flex h-14 items-center border-b px-3",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-foreground text-background">
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4"
                fill="none"
                aria-hidden="true"
              >
                <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" fill="currentColor" />
                <rect
                  x="11.5"
                  y="2.5"
                  width="6"
                  height="6"
                  rx="1.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <rect
                  x="2.5"
                  y="11.5"
                  width="15"
                  height="6"
                  rx="1.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
              </svg>
            </span>
            {!collapsed && (
              <span className="text-sm font-semibold tracking-tight">
                ClientOS
              </span>
            )}
          </Link>
          {!isMobile && (
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {!collapsed && (
          <div className="border-b px-3 py-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Demo Perspective
              </span>
              <span className="rounded border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-secondary-foreground">
                Role
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {DEMO_ROLES.map((r) => {
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRole(r.id);
                      if (isMobile) setMobileOpen(false);
                    }}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-left text-xs font-medium transition-colors",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-transparent bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-4 overflow-y-auto px-2 py-3"
        >
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => item.roles.includes(role));
            if (items.length === 0) return null;
            return (
              <div key={group.label} className="space-y-0.5">
                {!collapsed && (
                  <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.to === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={cn(
                        "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                        collapsed && "justify-center px-0",
                        active
                          ? "bg-muted text-foreground font-semibold ring-1 ring-border"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="space-y-1 border-t p-2">
          <button
            type="button"
            onClick={openJourney}
            title="Meridian Retail 14-step demo guide"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              collapsed && "justify-center px-0"
            )}
          >
            <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Meridian Journey (14)</span>}
          </button>

          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Toggle light/dark theme"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              collapsed && "justify-center px-0"
            )}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {!collapsed && (
              <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setResetDialogOpen(true)}
            title="Reset Demo Data"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              collapsed && "justify-center px-0"
            )}
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Reset Demo Data</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside
        className={cn(
          "hidden shrink-0 border-r transition-all duration-200 md:block",
          sidebarCollapsed ? "w-16" : "w-60"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r bg-card shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {NAV_ITEMS.find((n) =>
                  n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)
                )?.label ?? "Client Workspace"}
              </span>
              <span aria-hidden="true">/</span>
              <span className="hidden sm:inline">
                Acting as{" "}
                <strong className="font-medium text-foreground">
                  {actorName}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 rounded-md border bg-muted/50 p-0.5 sm:flex">
              {DEMO_ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={cn(
                    "rounded px-2 py-1 text-[11px] font-medium transition-colors",
                    role === r.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={openJourney}
              className="hidden lg:inline-flex"
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Journey Guide
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Demo Workspace</DialogTitle>
            <DialogDescription>
              Choose whether to restore the pre-seeded Meridian Retail at-risk
              scenario or reset to a clean slate to run all 14 steps from Step 1.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5 pt-1">
            <button
              type="button"
              disabled={resetting}
              onClick={async () => {
                await resetDemo("default");
                setResetDialogOpen(false);
              }}
              className="flex flex-col items-start rounded-md border p-3 text-left transition-colors hover:bg-accent disabled:opacity-50"
            >
              <span className="text-xs font-semibold text-foreground">
                Restore Default Seed (Meridian Retail At-Risk State)
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                Restores Meridian Retail (₹2,00,000 contract, ₹80,000 paid,
                Milestone 2 rejected, ₹1,20,000 revenue at risk) plus sample
                pipeline deals.
              </span>
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={async () => {
                await resetDemo("clean");
                setResetDialogOpen(false);
              }}
              className="flex flex-col items-start rounded-md border p-3 text-left transition-colors hover:bg-accent disabled:opacity-50"
            >
              <span className="text-xs font-semibold text-foreground">
                Clean Slate for Full Step 1–14 Walkthrough
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                Keeps employees only so you can walk through creating Meridian
                Retail from Lead → Feasibility → Agreement → Delivery → Payment.
              </span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={journeyOpen} onOpenChange={setJourneyOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Meridian Retail — 14-Step Lifecycle Journey</DialogTitle>
            <DialogDescription>
              Live database checklist tracking Meridian Retail across Sales,
              Delivery, Customer, and Finance perspectives.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
            {JOURNEY_STEPS.map((step) => {
              const done = journeyStatus?.[step.key] ?? false;
              return (
                <div
                  key={step.num}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {done ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={cn(
                        "font-medium",
                        done ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {step.num}. {step.label}
                    </span>
                  </div>
                  <Link
                    to={step.to}
                    onClick={() => {
                      setRole(step.role);
                      setJourneyOpen(false);
                    }}
                    className="shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                  >
                    Open ({step.role})
                  </Link>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
