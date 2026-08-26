import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { QuickAdd } from "@/components/QuickAdd";
import { useAuth } from "@/hooks/use-auth";

const TABS = [
  { to: "/today", label: "Today" },
  { to: "/subjects", label: "Subjects" },
  { to: "/exams", label: "Exams" },
  { to: "/progress", label: "Progress" },
] as const;

export function AppShell({
  title,
  subtitle,
  back,
  quickAdd = true,
  quickAddSubjectId,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  back?: { to: string; label: string } | undefined;
  quickAdd?: boolean | undefined;
  quickAddSubjectId?: string | undefined;
  children: ReactNode;
}) {
  const { user } = useAuth();

  const initials = (user?.email ?? "?").replace(/@.*/, "").slice(0, 2).toUpperCase();

  return (
    <div className="paper-grid min-h-screen bg-paper pb-32 font-sans text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 px-5 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col">
            {back ? (
              <Link to={back.to} className="label-mono transition-colors hover:text-ink">
                ← {back.label}
              </Link>
            ) : (
              <span className="label-mono">ExamPilot</span>
            )}
            <h1 className="truncate text-xl font-bold tracking-tight">{title}</h1>
            {subtitle ? <p className="hidden text-[11px] text-soft md:block">{subtitle}</p> : null}
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {TABS.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-soft transition-colors hover:text-ink"
                activeProps={{ className: "text-ink font-semibold bg-line/60" }}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
          <Link
            to="/settings"
            title="Profile & settings"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-line/50 text-xs font-bold transition-colors hover:bg-line"
          >
            {initials}
          </Link>
        </div>
        {subtitle ? (
          <p className="mx-auto mt-1 max-w-3xl text-xs text-soft md:hidden">{subtitle}</p>
        ) : null}
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-5 pt-6">{children}</main>

      {quickAdd ? <QuickAdd subjectId={quickAddSubjectId} /> : null}

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-paper/90 px-5 pb-7 pt-3 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between">
          {TABS.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className="flex flex-col items-center gap-1 text-soft transition-colors hover:text-ink"
              activeProps={{ className: "text-ink" }}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`size-1.5 rounded-full ${isActive ? "bg-ink" : "bg-transparent"}`}
                  />
                  <span className="text-[10px] font-bold uppercase tracking-widest">
                    {tab.label}
                  </span>
                </>
              )}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="label-mono mb-3 px-1">{children}</h2>;
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="font-hand text-xl leading-tight text-soft">{children}</p>;
}

/** Larger empty state with an optional call to action. */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-paper p-6">
      <p className="font-hand text-2xl leading-none text-ink">{title}</p>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-soft">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Shared failure state for screens whose Supabase read did not complete. */
export function LoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="card-paper p-6">
      <p className="font-hand text-2xl leading-none text-accent">Couldn't load your plan.</p>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-soft">
        Check your connection and try again — nothing has been lost.
      </p>
      {onRetry ? (
        <button
          onClick={onRetry}
          className="mt-4 rounded-lg bg-ink px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-paper transition-colors hover:bg-accent"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
