import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CompletionSheet } from "@/components/CompletionSheet";
import { PrimaryButton, QuietButton } from "@/components/paper";
import { fetchPlannerData } from "@/lib/data";
import { subjectDotClass } from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/focus/$sessionId")({
  head: () => ({
    meta: [
      { title: "Focus Session — ExamPilot" },
      {
        name: "description",
        content:
          "A distraction-free revision timer for the current topic, with pause, resume and a confidence check when you finish.",
      },
      { property: "og:title", content: "Focus Session — ExamPilot" },
      { property: "og:description", content: "Timed, distraction-free revision for one topic." },
    ],
  }),
  component: FocusPage,
});

type TimerState = {
  /** Timestamp when the running stretch began; null while paused. */
  startedAt: number | null;
  /** Milliseconds banked from previous stretches. */
  accumulatedMs: number;
};

function storageKey(sessionId: string) {
  return `exampilot.focus.${sessionId}`;
}

function readState(sessionId: string): TimerState {
  try {
    const raw = window.localStorage.getItem(storageKey(sessionId));
    if (raw) {
      const parsed = JSON.parse(raw) as TimerState;
      if (typeof parsed.accumulatedMs === "number") return parsed;
    }
  } catch {
    /* ignore unreadable storage */
  }
  return { startedAt: Date.now(), accumulatedMs: 0 };
}

function elapsedMs(state: TimerState, now: number): number {
  return state.accumulatedMs + (state.startedAt ? now - state.startedAt : 0);
}

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${`${s}`.padStart(2, "0")}`;
}

function FocusPage() {
  const { sessionId } = Route.useParams();
  const navigate = Route.useNavigate();
  const { data } = useQuery({ queryKey: ["planner"], queryFn: fetchPlannerData });

  const [state, setState] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [finishing, setFinishing] = useState(false);

  // Timing is derived from timestamps, so backgrounding the app stays accurate.
  useEffect(() => {
    setState(readState(sessionId));
  }, [sessionId]);

  useEffect(() => {
    if (!state) return;
    window.localStorage.setItem(storageKey(sessionId), JSON.stringify(state));
  }, [state, sessionId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const session = data?.sessions.find((s) => s.id === sessionId);
  const topic = data?.topics.find((t) => t.id === session?.topic_id);
  const subject = data?.subjects.find((s) => s.id === session?.subject_id);

  const totalMs = (session?.duration_minutes ?? 0) * 60000;
  const elapsed = state ? elapsedMs(state, now) : 0;
  const remaining = Math.max(0, totalMs - elapsed);
  const running = Boolean(state?.startedAt);
  const progress = totalMs ? Math.min(100, (elapsed / totalMs) * 100) : 0;

  function pause() {
    setState((prev) =>
      prev && prev.startedAt
        ? { startedAt: null, accumulatedMs: prev.accumulatedMs + (Date.now() - prev.startedAt) }
        : prev,
    );
  }

  function resume() {
    setState((prev) => (prev && !prev.startedAt ? { ...prev, startedAt: Date.now() } : prev));
  }

  function clearTimer() {
    window.localStorage.removeItem(storageKey(sessionId));
  }

  // Reopening a session that is already finished must not offer completion again.
  if (data && session && session.status !== "planned") {
    return (
      <div className="paper-grid grid min-h-screen place-items-center bg-paper px-5 text-center font-sans text-ink">
        <div>
          <p className="font-hand text-2xl">
            {session.status === "completed"
              ? "This session is already logged."
              : "This session was marked missed."}
          </p>
          <Link to="/today" className="label-mono mt-3 inline-block hover:text-ink">
            ← Back to Today
          </Link>
        </div>
      </div>
    );
  }

  if (data && !session) {
    return (
      <div className="paper-grid grid min-h-screen place-items-center bg-paper px-5 text-center font-sans text-ink">
        <div>
          <p className="font-hand text-2xl">That session isn't in your plan any more.</p>
          <Link to="/today" className="label-mono mt-3 inline-block hover:text-ink">
            ← Back to Today
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="paper-grid min-h-screen bg-paper px-5 py-8 font-sans text-ink">
      <div className="mx-auto flex min-h-[80vh] max-w-md flex-col">
        <div className="flex items-center justify-between">
          <span className="label-mono">ExamPilot</span>
          <Link to="/today" className="label-mono hover:text-ink">
            Close
          </Link>
        </div>

        <div className="mt-10 flex flex-1 flex-col items-center justify-center text-center">
          <div className="flex items-center gap-2">
            <span
              className={`size-2 rounded-full ${subjectDotClass(subject?.color ?? "accent")}`}
            />
            <p className="label-mono">{subject?.name ?? "Subject"}</p>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{topic?.title ?? "Topic"}</h1>
          {topic?.syllabus_code ? (
            <p className="font-mono text-[11px] uppercase tracking-widest text-soft">
              {topic.syllabus_code}
            </p>
          ) : null}

          <p className="mt-8 text-6xl font-bold tabular-nums tracking-tighter">
            {clock(remaining)}
          </p>
          <p className="font-hand text-xl leading-none text-soft">
            {remaining === 0 ? "Time's up — finish when ready" : "remaining"}
          </p>

          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
          <p className="label-mono mt-2">
            {clock(elapsed)} studied of {session?.duration_minutes ?? 0} min
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {running ? (
              <QuietButton onClick={pause}>Pause</QuietButton>
            ) : (
              <QuietButton onClick={resume}>Resume</QuietButton>
            )}
            <PrimaryButton
              onClick={() => {
                pause();
                setFinishing(true);
              }}
            >
              End session
            </PrimaryButton>
          </div>
        </div>
      </div>

      <CompletionSheet
        open={finishing}
        onClose={() => setFinishing(false)}
        onCompleted={() => {
          clearTimer();
          navigate({ to: "/today" });
        }}
        sessionId={sessionId}
        topic={topic}
        subjectName={subject?.name}
      />
    </div>
  );
}
