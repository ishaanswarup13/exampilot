import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, EmptyState, LoadError, SectionLabel } from "@/components/AppShell";
import { CompletionSheet } from "@/components/CompletionSheet";
import { MoveToTodaySheet } from "@/components/MoveToTodaySheet";
import { PrimaryButton } from "@/components/paper";
import { SubjectSheet } from "@/components/SubjectSheet";
import {
  fetchPlannerData,
  generateTodaysSessions,
  missSession,
  moveSessionToToday,
  type PlannerData,
} from "@/lib/data";
import {
  addDaysISO,
  availabilityMinutes,
  checkMoveToToday,
  daysUntil,
  formatLongDate,
  formatWeekday,
  occupiedMinutes,
  subjectBorderClass,
  todayISO,
  upcomingExams,
  weekdayOf,
  WEEKDAY_INITIALS,
  type StudySession,
} from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/today")({
  head: () => ({
    meta: [
      { title: "Today — ExamPilot Revision Plan" },
      {
        name: "description",
        content:
          "Your revision queue for today, ordered by exam urgency, topic weakness and how long since you last revised.",
      },
      { property: "og:title", content: "Today — ExamPilot" },
      {
        property: "og:description",
        content: "Today's revision queue, ranked by urgency, weakness and recency.",
      },
    ],
  }),
  component: TodayPage,
});

function TodayPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["planner"],
    queryFn: fetchPlannerData,
  });
  const today = todayISO();
  const [addSubject, setAddSubject] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);
  const [overflow, setOverflow] = useState<{
    session: StudySession;
    needed: number;
    remaining: number;
  } | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["planner"] });

  const moveToToday = useMutation({
    mutationFn: async (session: StudySession) => ({
      session,
      result: await moveSessionToToday(session.id),
    }),
    onSuccess: ({ session, result }) => {
      invalidate();
      if (result.outcome === "full") {
        // The server had the final word on capacity: offer the explicit override.
        setOverflow({
          session,
          needed: session.duration_minutes,
          remaining: result.remaining ?? 0,
        });
        return;
      }
      if (result.outcome === "duplicate") {
        toast.error("That topic is already booked for today.");
        return;
      }
      toast.success("Moved to today");
    },
    onError: (error: Error) => toast.error(error.message || "Couldn't move the session"),
  });

  const generate = useMutation({
    mutationFn: async (planner: PlannerData) => generateTodaysSessions(planner),
    onSuccess: (count) => {
      invalidate();
      toast.success(count ? `${count} session${count > 1 ? "s" : ""} added` : "No room left today");
    },
    onError: () => toast.error("Couldn't build the plan"),
  });

  const miss = useMutation({
    mutationFn: async ({ id, planner }: { id: string; planner: PlannerData }) =>
      missSession(id, planner),
    onSuccess: ({ rescheduledTo, alreadyHandled }) => {
      invalidate();
      if (alreadyHandled) return;
      if (rescheduledTo) toast.success(`Moved to ${formatWeekday(rescheduledTo)}`);
      else toast.error("No available study slot before this exam.");
    },
    onError: () => toast.error("Couldn't reschedule"),
  });

  if (isError) {
    return (
      <AppShell title="Today">
        <LoadError onRetry={() => void refetch()} />
      </AppShell>
    );
  }

  if (isLoading || !data) {
    return (
      <AppShell title="Today">
        <p className="label-mono">Loading your plan…</p>
      </AppShell>
    );
  }

  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const topicById = new Map(data.topics.map((t) => [t.id, t]));
  const todaySessions = data.sessions
    .filter((s) => s.scheduled_date === today)
    .sort((a, b) => Number(b.priority) - Number(a.priority));
  // Missed sessions have been moved on, so they no longer count toward today's goal.
  const activeSessions = todaySessions.filter((s) => s.status !== "missed");
  const done = activeSessions.filter((s) => s.status === "completed");
  const focusedMinutes = done.reduce((sum, s) => sum + s.duration_minutes, 0);
  const pct = activeSessions.length ? Math.round((done.length / activeSessions.length) * 100) : 0;
  const recommendedId = todaySessions.find((s) => s.status === "planned")?.id;

  const nextExams = upcomingExams(data.exams, today).slice(0, 3);

  const loads = Array.from({ length: 7 }, (_, offset) => {
    const date = addDaysISO(today, offset);
    const capacity = availabilityMinutes(data.availability, date);
    const booked = occupiedMinutes(data.sessions, date);
    return { date, capacity, booked, isToday: offset === 0 };
  });
  const maxLoad = Math.max(60, ...loads.map((l) => Math.max(l.capacity, l.booked)));

  const isNewStudent = data.subjects.length === 0 || data.topics.length === 0;
  const completingSession = todaySessions.find((s) => s.id === completing);
  const completingTopic = completingSession ? topicById.get(completingSession.topic_id) : undefined;

  // Replacement sessions that the planner pushed to a later day.
  const rescheduledAhead = data.sessions
    .filter((s) => s.status === "planned" && s.scheduled_date > today && s.reschedule_count > 0)
    .sort((a, b) => (a.scheduled_date < b.scheduled_date ? -1 : 1));

  function requestMoveToToday(session: StudySession) {
    const check = checkMoveToToday({
      session,
      exams: data!.exams,
      availability: data!.availability,
      allSessions: data!.sessions,
      today,
    });
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    if (check.overflow) {
      setOverflow({ session, needed: check.needed, remaining: check.remaining });
      return;
    }
    moveToToday.mutate(session);
  }

  return (
    <AppShell title="Today" subtitle={formatLongDate(today)}>
      {isNewStudent ? (
        <EmptyState
          title="Your revision plan starts here."
          body="Add a subject, its topics and an exam date. ExamPilot will build your study plan around your available time."
          action={<PrimaryButton onClick={() => setAddSubject(true)}>Add Subject</PrimaryButton>}
        />
      ) : null}

      <section className="rise">
        <div className="card-paper flex items-start justify-between p-5">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="text-3xl font-bold tracking-tighter">{pct}%</span>
              <span className="font-hand -rotate-2 text-lg leading-none text-success">
                {pct >= 100 ? "All done!" : pct > 0 ? "On track!" : "Let's begin"}
              </span>
            </div>
            <p className="text-sm leading-tight text-soft">
              {done.length} of {activeSessions.length} sessions completed.
              <br />
              {focusedMinutes} mins focused today.
            </p>
          </div>
          <button
            onClick={() => generate.mutate(data)}
            disabled={generate.isPending}
            className="rounded-xl bg-ink px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-paper transition-colors hover:bg-accent disabled:opacity-60"
          >
            Build plan
          </button>
        </div>
      </section>

      {nextExams.length ? (
        <section className="rise">
          <SectionLabel>Upcoming exams</SectionLabel>
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-2">
            {nextExams.map((exam) => {
              const subject = subjectById.get(exam.subject_id);
              const days = daysUntil(exam.exam_date, today);
              return (
                <div
                  key={exam.id}
                  className={`card-paper w-40 shrink-0 border-l-4 p-3 ${subjectBorderClass(subject?.color ?? "accent")}`}
                >
                  <p className="truncate text-[10px] font-bold uppercase text-soft">
                    {subject?.name ?? "Subject"}
                  </p>
                  <p className="text-lg font-bold tabular-nums">
                    {days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"}`}
                  </p>
                  <p className="truncate text-[11px] text-soft">{exam.title}</p>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="rise">
        <SectionLabel>Study queue</SectionLabel>
        {todaySessions.length === 0 ? (
          <p className="font-hand text-xl leading-tight text-soft">
            Nothing booked yet — tap Build plan and ExamPilot will fill today's free time.
          </p>
        ) : (
          <div className="space-y-2">
            {todaySessions.map((session) => {
              const topic = topicById.get(session.topic_id);
              const subject = subjectById.get(session.subject_id);
              const exam = upcomingExams(data.exams, today).find(
                (e) => e.subject_id === session.subject_id,
              );
              const urgent = exam ? daysUntil(exam.exam_date, today) <= 7 : false;
              const isRecommended = session.id === recommendedId;

              if (session.status === "completed") {
                return (
                  <div
                    key={session.id}
                    className="flex items-center gap-4 rounded-2xl bg-success/10 p-4"
                  >
                    <div className="grid size-6 shrink-0 place-items-center rounded-lg bg-success text-[11px] text-paper">
                      ✓
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold line-through decoration-soft/60">
                        {topic?.title}
                      </p>
                      <p className="font-mono text-[11px] uppercase text-soft">
                        {subject?.name} • {session.duration_minutes}m done
                      </p>
                    </div>
                  </div>
                );
              }

              if (session.status === "missed") {
                return (
                  <div
                    key={session.id}
                    className="flex items-center gap-4 rounded-2xl bg-line/25 p-4"
                  >
                    <div className="grid size-6 shrink-0 place-items-center rounded-lg border-2 border-line text-[10px] text-soft">
                      ✕
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-soft">{topic?.title}</p>
                      <p className="font-mono text-[11px] uppercase text-soft">
                        {subject?.name} • moved to a later day
                      </p>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={session.id}
                  className={`card-paper p-4 ${isRecommended ? "outline-2 outline-ink/25" : ""}`}
                >
                  {isRecommended ? (
                    <p className="font-hand mb-1 text-lg leading-none text-accent">
                      Next up — start here
                    </p>
                  ) : null}
                  <div className="flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {topic?.syllabus_code ? (
                          <span className="font-mono text-[11px] text-soft">
                            {topic.syllabus_code}{" "}
                          </span>
                        ) : null}
                        {topic?.title ?? "Topic"}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <p className="shrink-0 font-mono text-[11px] uppercase text-soft">
                          {subject?.name} • {session.duration_minutes}m
                        </p>
                        {urgent ? (
                          <span className="rounded-md bg-accent/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-accent">
                            Urgent
                          </span>
                        ) : null}
                        {topic && topic.confidence <= 2 ? (
                          <span className="rounded-md bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                            Weak
                          </span>
                        ) : null}
                        {session.reschedule_count > 0 ? (
                          <span className="font-hand text-base leading-none text-soft">moved</span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      disabled={miss.isPending}
                      onClick={() => miss.mutate({ id: session.id, planner: data })}
                      className="rounded-lg border border-line disabled:opacity-50 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft transition-colors hover:border-accent/50 hover:text-accent"
                    >
                      Miss
                    </button>
                    <button
                      onClick={() =>
                        navigate({ to: "/focus/$sessionId", params: { sessionId: session.id } })
                      }
                      className={
                        isRecommended
                          ? "rounded-lg bg-ink px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-paper transition-colors hover:bg-accent"
                          : "rounded-lg border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-ink transition-colors hover:border-ink"
                      }
                    >
                      Start
                    </button>
                  </div>
                  {!isRecommended ? null : (
                    <p className="mt-2 text-[11px] text-soft">
                      Highest priority right now — weakest topic with the nearest exam.
                    </p>
                  )}
                  <button
                    onClick={() => setCompleting(session.id)}
                    className="mt-2 font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
                  >
                    Log without timer
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p className="font-hand mt-2 text-lg leading-tight text-soft">
          Miss a session and it reschedules to your next free day before the exam.
        </p>
      </section>

      {rescheduledAhead.length ? (
        <section className="rise">
          <SectionLabel>Rescheduled ahead</SectionLabel>
          <div className="space-y-2">
            {rescheduledAhead.map((session) => {
              const topic = topicById.get(session.topic_id);
              const subject = subjectById.get(session.subject_id);
              return (
                <div key={session.id} className="card-paper flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{topic?.title ?? "Topic"}</p>
                    <p className="font-mono text-[11px] uppercase text-soft">
                      {subject?.name} • {formatWeekday(session.scheduled_date)} •{" "}
                      {session.duration_minutes}m
                    </p>
                  </div>
                  <button
                    disabled={moveToToday.isPending}
                    onClick={() => requestMoveToToday(session)}
                    className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                  >
                    Move to Today
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="rise card-paper p-4">
        <h3 className="label-mono mb-3">Week load</h3>
        <div className="flex h-20 items-end gap-1.5">
          {loads.map((load) => (
            <div key={load.date} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-16 w-full items-end">
                <div
                  className={`w-full rounded-t-sm ${load.isToday ? "bg-accent" : "bg-line"}`}
                  style={{ height: `${Math.max(4, (load.booked / maxLoad) * 100)}%` }}
                />
              </div>
              <span
                className={`font-mono text-[9px] uppercase ${load.isToday ? "font-bold text-accent" : "text-soft"}`}
              >
                {WEEKDAY_INITIALS[weekdayOf(load.date)]}
              </span>
            </div>
          ))}
        </div>
        <Link to="/settings" className="label-mono mt-3 inline-block hover:text-ink">
          Edit weekly availability →
        </Link>
      </section>

      <SubjectSheet open={addSubject} onClose={() => setAddSubject(false)} />
      <CompletionSheet
        open={completing !== null}
        onClose={() => setCompleting(null)}
        sessionId={completing}
        topic={completingTopic}
        subjectName={
          completingSession ? subjectById.get(completingSession.subject_id)?.name : undefined
        }
      />
      <MoveToTodaySheet
        open={overflow !== null}
        onClose={() => setOverflow(null)}
        sessionId={overflow?.session.id ?? null}
        topicTitle={
          overflow ? (topicById.get(overflow.session.topic_id)?.title ?? "This session") : ""
        }
        needed={overflow?.needed ?? 0}
        remaining={overflow?.remaining ?? 0}
      />
    </AppShell>
  );
}
