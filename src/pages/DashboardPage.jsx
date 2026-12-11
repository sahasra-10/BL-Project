import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileWarning,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApp } from "@/components/providers/app-context";
import { formatINR, formatRelativeTime, cn } from "@/lib/format";

export default function DashboardPage() {
  const { refreshTick, role, setRole, setJourneyOpen, resetDemo, resetting } =
    useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load dashboard metrics");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-52 animate-pulse rounded-lg border bg-card" />
        <div className="h-16 animate-pulse rounded-lg border bg-card" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-lg border bg-card" />
          <div className="h-64 animate-pulse rounded-lg border bg-card" />
          <div className="h-64 animate-pulse rounded-lg border bg-card" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-medium text-foreground">
          {error ?? "Could not load dashboard."}
        </p>
        <Button onClick={load} variant="outline" className="mt-3">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      </Card>
    );
  }

  const { metrics } = data;
  const totalMilestones = (data.milestoneBreakdown ?? []).reduce(
    (s, m) => s + m.value,
    0
  );
  const teamCapacityData =
    Array.isArray(data.teamCapacity) && data.teamCapacity.length > 0
      ? data.teamCapacity
      : (data.employees ?? []).map((e) => ({
          name: String(e.name || "").split(" ")[0],
          allocated: e.allocatedHours ?? 0,
          available: Math.max(0, (e.weeklyCapacityHours ?? 40) - (e.allocatedHours ?? 0)),
        }));

  // Compute proportional segments for the Commitment Capital Allocation Bar
  const lifecycleMap = Object.fromEntries(
    (data.financialLifecycle ?? []).map((item) => [item.name, item.amount])
  );
  const contractedTotal = lifecycleMap["Contracted"] || 0;
  const collectedAmt = lifecycleMap["Collected"] || 0;
  const outstandingAmt = lifecycleMap["Outstanding"] || 0;
  const eligibleAmt = lifecycleMap["Eligible Unbilled"] || 0;
  const atRiskAmt = lifecycleMap["At Risk"] || 0;
  const allocatedDenominator = Math.max(
    contractedTotal,
    collectedAmt + outstandingAmt + eligibleAmt + atRiskAmt,
    1
  );

  const allocationSegments = [
    { label: "Collected", amount: collectedAmt, color: "#047857" },
    { label: "Outstanding", amount: outstandingAmt, color: "#d97706" },
    { label: "Eligible Unbilled", amount: eligibleAmt, color: "#0284c7" },
    { label: "At Risk", amount: atRiskAmt, color: "#dc2626" },
  ];

  // 5-stage commitment pipeline nodes
  const journeyValues = Object.values(data.journeyStatus ?? {});
  const completedJourneyCount = journeyValues.filter(Boolean).length;

  const lifecycleNodes = [
    {
      step: "01",
      title: "Leads",
      metric: String(metrics.totalLeads),
      sub: "Prospects",
      to: "/pipeline",
      state: metrics.totalLeads > 0 ? "ok" : "idle",
    },
    {
      step: "02",
      title: "Pipeline",
      metric: formatINR(metrics.pipelineValue),
      sub: `${metrics.activeDeals} open deals`,
      to: "/pipeline",
      state:
        metrics.pendingApprovalsBreakdown.feasibilityReviews > 0
          ? "warn"
          : "ok",
    },
    {
      step: "03",
      title: "Clients",
      metric: String(metrics.activeClients),
      sub: "Active contracts",
      to: "/clients",
      state: "ok",
    },
    {
      step: "04",
      title: "Acceptance",
      metric: String(metrics.pendingApprovalsBreakdown.customerAcceptances),
      sub: "Awaiting customer",
      to: "/portal",
      state: metrics.revenueAtRisk > 0 ? "risk" : "ok",
    },
    {
      step: "05",
      title: "Receivables",
      metric: formatINR(metrics.outstandingInvoicesAmount),
      sub: `${metrics.outstandingInvoicesCount} open inv.`,
      to: "/finance",
      state: metrics.revenueAtRisk > 0 ? "risk" : "ok",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Hero: Commitment Flow Canvas + Risk Spotlight */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left 8 cols: Interactive Commitment Architecture */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                Commitment Lifecycle Architecture
              </CardTitle>
              <CardDescription>
                Every rupee of contracted revenue flows through verified feasibility, delivery, and customer acceptance gates.
              </CardDescription>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setJourneyOpen(true)}
              >
                Meridian {completedJourneyCount}/14
              </Button>
              {role === "Customer" ? (
                <Button size="sm" asChild>
                  <Link to="/portal">Customer Portal</Link>
                </Button>
              ) : (
                <Button size="sm" asChild>
                  <Link to="/pipeline">Open Pipeline</Link>
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-4">
            {/* 5 Connected Lifecycle Gate Nodes */}
            <div className="grid gap-2 sm:grid-cols-5">
              {lifecycleNodes.map((node, idx) => (
                <Link
                  key={node.step}
                  to={node.to}
                  onClick={() => {
                    if (node.to === "/portal") setRole("Customer");
                  }}
                  className={cn(
                    "group relative flex flex-col justify-between rounded-md border p-3 transition-colors hover:border-foreground/40 hover:bg-muted/50",
                    node.state === "risk" &&
                      "border-rose-500/40 bg-rose-500/[0.04]",
                    node.state === "warn" &&
                      "border-amber-500/40 bg-amber-500/[0.04]"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                      {node.step} · {node.title.toUpperCase()}
                    </span>
                    {idx < lifecycleNodes.length - 1 && (
                      <ChevronRight
                        className="hidden h-3 w-3 text-muted-foreground sm:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-2">
                    <p className="text-base font-semibold tabular-nums tracking-tight text-foreground">
                      {node.metric}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {node.sub}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {/* Proportional Contracted Capital Allocation Bar */}
            <div className="space-y-2 rounded-md border bg-muted/30 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">
                  Contracted Commitment Allocation ({formatINR(contractedTotal)})
                </span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {contractedTotal > 0
                    ? `${Math.round((collectedAmt / contractedTotal) * 100)}% collected`
                    : "No active contracts"}
                </span>
              </div>

              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                {allocationSegments.map((seg) => {
                  const pct = (seg.amount / allocatedDenominator) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={seg.label}
                      style={{ width: `${pct}%`, backgroundColor: seg.color }}
                      title={`${seg.label}: ${formatINR(seg.amount)}`}
                      className="h-full transition-all duration-300"
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                {allocationSegments.map((seg) => (
                  <div key={seg.label} className="flex items-center gap-2 text-[11px]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="block truncate text-muted-foreground">
                        {seg.label}
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatINR(seg.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right 4 cols: High-Contrast Risk & Gate Spotlight */}
        <Card
          className={cn(
            "flex flex-col justify-between lg:col-span-4",
            metrics.revenueAtRisk > 0
              ? "border-rose-600/50 bg-[#1B1716] text-[#F7F5F0] dark:bg-[#1E1414]"
              : "bg-foreground text-background"
          )}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider opacity-75">
                {metrics.revenueAtRisk > 0
                  ? "Blocked Revenue Gate"
                  : "Commitment Integrity"}
              </span>
              {metrics.revenueAtRisk > 0 ? (
                <ShieldAlert className="h-4 w-4 text-rose-400" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              )}
            </div>
            <div className="pt-2">
              <p className="text-3xl font-semibold tabular-nums tracking-tight">
                {formatINR(metrics.revenueAtRisk)}
              </p>
              <p className="mt-1 text-xs opacity-80">
                {metrics.revenueAtRisk > 0
                  ? `${data.revenueAtRiskItems.length} unissued billing milestone blocked by disputed or overdue delivery.`
                  : "All unissued billing milestones are unblocked across active clients."}
              </p>
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-2">
            {data.revenueAtRiskItems.length > 0 ? (
              <div className="space-y-2">
                {data.revenueAtRiskItems.map((item) => (
                  <div
                    key={item.billingConditionId}
                    className="rounded-md border border-white/15 bg-white/5 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{item.clientName}</span>
                      <span className="font-mono font-semibold text-rose-300 tabular-nums">
                        {formatINR(item.amount)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {item.milestoneTitle} · {item.riskReasons.join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-md border border-current/15 bg-current/5 p-2.5 text-xs">
                <p className="font-medium">Zero unbilled revenue at risk</p>
                <p className="mt-0.5 text-[11px] opacity-75">
                  Collected {formatINR(collectedAmt)} · Outstanding{" "}
                  {formatINR(outstandingAmt)}.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/15 pt-3 text-[11px]">
              <span className="opacity-80 tabular-nums">
                {metrics.pendingApprovals} pending approvals
              </span>
              <Link
                to={
                  data.revenueAtRiskItems[0]
                    ? `/clients/${data.revenueAtRiskItems[0].clientId}`
                    : "/finance"
                }
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:opacity-80"
              >
                {data.revenueAtRiskItems[0]
                  ? "Inspect Client"
                  : "Open Finance"}
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hairline-Divided Architectural Ledger Strip (all 7 metrics preserved) */}
      <section
        aria-label="Database metrics ledger"
        className="grid grid-cols-2 divide-y rounded-lg border bg-card sm:grid-cols-3 lg:grid-cols-7 lg:divide-x lg:divide-y-0"
      >
        {[
          { label: "Total Leads", val: metrics.totalLeads, sub: "All stages" },
          { label: "Active Deals", val: metrics.activeDeals, sub: "Open pipeline" },
          { label: "Active Clients", val: metrics.activeClients, sub: "In delivery" },
          { label: "Pipeline Value", val: formatINR(metrics.pipelineValue), sub: "Open deals" },
          {
            label: "Revenue at Risk",
            val: formatINR(metrics.revenueAtRisk),
            sub: `${data.revenueAtRiskItems.length} blocked`,
            danger: metrics.revenueAtRisk > 0,
          },
          {
            label: "Outstanding",
            val: formatINR(metrics.outstandingInvoicesAmount),
            sub: `${metrics.outstandingInvoicesCount} invoices`,
          },
          {
            label: "Pending Gates",
            val: metrics.pendingApprovals,
            sub: `${metrics.pendingApprovalsBreakdown.ownershipHandoffs} handoffs · ${metrics.pendingApprovalsBreakdown.feasibilityReviews} feas.`,
          },
        ].map((cell) => (
          <div key={cell.label} className="px-4 py-3">
            <span className="block text-[11px] font-medium text-muted-foreground">
              {cell.label}
            </span>
            <span
              className={cn(
                "mt-1 block text-lg font-semibold tabular-nums tracking-tight",
                cell.danger && "text-rose-700 dark:text-rose-400"
              )}
            >
              {cell.val}
            </span>
            <span className="block text-[10px] text-muted-foreground">
              {cell.sub}
            </span>
          </div>
        ))}
      </section>

      {/* Three Question-Driven Visualizations */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Where does pipeline value sit?</CardTitle>
            <CardDescription>
              Deal contract totals across Discovery to Won/Lost stages.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.pipelineByStage}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="pipelineFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="hsl(var(--border))"
                />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [formatINR(value), "Value"]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#047857"
                  strokeWidth={2}
                  fill="url(#pipelineFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Are milestones passing acceptance?</CardTitle>
            <CardDescription>
              Delivery milestone outcomes across active agreements.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {totalMilestones === 0 ? (
              <div className="flex h-52 flex-col justify-between rounded-md border border-dashed bg-muted/30 p-3.5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">
                    No active delivery milestones yet
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Approve a deal and activate an agreement, or restore the seeded Meridian Retail scenario.
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={resetting}
                  onClick={() => resetDemo("default")}
                  className="w-fit"
                >
                  {resetting ? "Loading..." : "Load Meridian Demo"}
                </Button>
              </div>
            ) : (
              <div className="grid items-center gap-3 sm:grid-cols-2">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.milestoneBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={68}
                        paddingAngle={3}
                      >
                        {data.milestoneBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          borderColor: "hsl(var(--border))",
                          borderRadius: "8px",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  <div className="border-b pb-1.5">
                    <span className="text-[11px] text-muted-foreground">
                      Total Milestones
                    </span>
                    <p className="text-lg font-semibold tabular-nums">
                      {totalMilestones}
                    </p>
                  </div>
                  {data.milestoneBreakdown.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="text-muted-foreground">{item.name}</span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Who has delivery capacity?</CardTitle>
            <CardDescription>
              Weekly allocated vs available hours for deal feasibility checks.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={teamCapacityData}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="hsl(var(--border))"
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}h`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={60}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.5)" }}
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value, name) => [
                    `${value}h`,
                    name === "allocated" ? "Allocated" : "Available",
                  ]}
                />
                <Bar dataKey="allocated" stackId="cap" fill="#047857" />
                <Bar
                  dataKey="available"
                  stackId="cap"
                  fill="#d6d3cd"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Operational Split: Needs Attention + Commitment Ledger */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle>Needs Attention</CardTitle>
              <CardDescription>
                Actionable blockers across billing, customer reviews, handoffs, and capacity.
              </CardDescription>
            </div>
            <span className="rounded-md border bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums">
              {data.needsAttention.length} open
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.needsAttention.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed py-8 text-center">
                <CheckCircle2
                  className="h-5 w-5 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-medium text-foreground">
                  No blockers or commitments at risk
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Create a lead in Pipeline or review active clients to continue.
                </p>
              </div>
            ) : (
              data.needsAttention.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 rounded-md border p-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {item.severity === "critical" ? (
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileWarning
                          className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.category}
                      </span>
                    </div>
                    <p className="truncate text-xs font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="line-clamp-1 text-[11px] text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild className="shrink-0">
                    <Link
                      to={item.href}
                      onClick={() => {
                        if (item.href === "/portal") setRole("Customer");
                      }}
                    >
                      {item.actionLabel}
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle>Recent Activity Timeline</CardTitle>
            <CardDescription>
              Shared chronological ledger across all customer commitments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No activity recorded yet.
              </p>
            ) : (
              <ol className="space-y-3 border-l pl-4">
                {data.recentActivity.slice(0, 8).map((act) => (
                  <li key={act.id} className="relative space-y-0.5">
                    <span
                      className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-background bg-primary"
                      aria-hidden="true"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {act.actorName} · {act.actorRole}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        {formatRelativeTime(act.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-foreground">
                      {act.title}
                    </p>
                    {act.detail && (
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {act.detail}
                      </p>
                    )}
                    {act.client && (
                      <Link
                        to={`/clients/${act.client.id}`}
                        className="inline-block text-[11px] font-medium text-primary hover:underline"
                      >
                        {act.client.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {data.revenueAtRiskItems.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Active Revenue at Risk Breakdown</CardTitle>
            <CardDescription>
              Each unissued billing milestone linked to a rejected or overdue delivery milestone is counted once.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="pb-2 font-medium">Client</th>
                    <th className="pb-2 font-medium">Agreement</th>
                    <th className="pb-2 font-medium">Blocked Milestone</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Risk Reason</th>
                    <th className="pb-2 text-right font-medium">At-Risk Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.revenueAtRiskItems.map((item) => (
                    <tr key={item.billingConditionId} className="hover:bg-muted/40">
                      <td className="py-2.5 font-medium">
                        <Link
                          to={`/clients/${item.clientId}`}
                          className="text-primary hover:underline"
                        >
                          {item.clientName}
                        </Link>
                      </td>
                      <td className="py-2.5 font-mono text-[11px]">
                        {item.agreementCode}
                      </td>
                      <td className="py-2.5">{item.milestoneTitle}</td>
                      <td className="py-2.5">
                        <StatusBadge status={item.milestoneStatus} />
                      </td>
                      <td className="py-2.5 text-muted-foreground">
                        {item.riskReasons.join(" · ")}
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                        {formatINR(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
