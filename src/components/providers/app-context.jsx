import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { DEMO_ROLES } from "@/lib/domain";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const navigate = useNavigate();
  const [role, setRoleState] = useState("Sales");
  const [theme, setThemeState] = useState("light");
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [resetting, setResetting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    try {
      const savedRole = localStorage.getItem("clientos_role");
      if (
        savedRole &&
        ["Sales", "Delivery", "Finance", "Customer"].includes(savedRole)
      ) {
        setRoleState(savedRole);
      }
      const savedCollapsed = localStorage.getItem("clientos_sidebar_collapsed");
      if (savedCollapsed === "true") {
        setSidebarCollapsedState(true);
      }
      const savedTheme = localStorage.getItem("clientos_theme");
      if (savedTheme === "dark") {
        setThemeState("dark");
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    } catch {
      // Ignore storage access issues
    }
  }, []);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
    if (nextTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("clientos_theme", nextTheme);
    } catch {
      // ignore
    }
  }, []);

  const setRole = useCallback(
    (nextRole) => {
      setRoleState(nextRole);
      try {
        localStorage.setItem("clientos_role", nextRole);
      } catch {
        // ignore
      }
      if (nextRole === "Customer") {
        navigate("/portal");
      }
    },
    [navigate]
  );

  const setSidebarCollapsed = useCallback((v) => {
    setSidebarCollapsedState(v);
    try {
      localStorage.setItem("clientos_sidebar_collapsed", String(v));
    } catch {
      // ignore
    }
  }, []);

  const notify = useCallback((t) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const resetDemo = useCallback(
    async (mode) => {
      setResetting(true);
      try {
        const res = await fetch("/api/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to reset demo data");
        }
        notify({
          type: "success",
          title:
            mode === "clean"
              ? "Clean Step 1–14 walkthrough ready"
              : "Demo data restored",
          description:
            mode === "clean"
              ? "Start in Leads & Deals to create Meridian Retail from Step 1."
              : "Meridian Retail scenario and pipeline data restored.",
        });
        triggerRefresh();
      } catch (err) {
        notify({
          type: "error",
          title: "Reset failed",
          description:
            err instanceof Error ? err.message : "Could not reset database.",
        });
      } finally {
        setResetting(false);
      }
    },
    [notify, triggerRefresh]
  );

  const actorName =
    DEMO_ROLES.find((r) => r.id === role)?.defaultActor ?? "Aarav Mehta";

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,
        theme,
        setTheme,
        actorName,
        sidebarCollapsed,
        setSidebarCollapsed,
        journeyOpen,
        setJourneyOpen,
        notify,
        resetDemo,
        resetting,
        refreshTick,
        triggerRefresh,
      }}
    >
      {children}

      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="flex items-start gap-2.5 rounded-lg border bg-card p-3 shadow-lg transition-all duration-150 animate-in fade-in slide-in-from-bottom-2"
          >
            {t.type === "success" && (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
            {t.type === "error" && (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
            )}
            {t.type === "info" && (
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() =>
                setToasts((prev) => prev.filter((x) => x.id !== t.id))
              }
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
