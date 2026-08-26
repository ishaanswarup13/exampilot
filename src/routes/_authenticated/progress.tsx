import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppShell, EmptyNote, EmptyState, LoadError, SectionLabel } from "@/components/AppShell";
import { ConfidenceBar } from "@/components/paper";
import { fetchPlannerData } from "@/lib/data";
import {
  addDaysISO,
  daysSince,
  lastRevisedLabel,
  subjectDotClass,
  subjectStats,
  todayISO,
  WEEKDAY_INITIALS,
} from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/progress")({
  head: () => ({
    meta: [
      { title: "Revision Progress & Confidence Map — ExamPilot" },
      {
        name: "description",
        content:
          "Sessions and focus minutes this week, revision coverage per subject, weak topics and topics you haven't revised recently.",
      },
      { property: "og:title", content: "Revision Progress — ExamPilot" },
      {
        property: "og:description",
        content: "Weekly focus, revision coverage and a topic-by-topic confidence map.",
      },
    ],
  }),
  component: ProgressPage,
});

function ProgressPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["planner"],
    queryFn: fetchPlannerData,
  });

  if (isError) {
    return (
      <AppShell title="Progress">
        <LoadError onRetry={() => void refetch()} />
      </AppShell>
    );
  }

  if (isLoading || !data) {
    return (
      <AppShell title="Progress">
        <p className="label-mono">Loading…</p>
      </AppShell>
    );
  }

  const today = todayISO();
  const completed = data.sessions.filter((s) => s.status === "completed");
  const missed = data.sessions.filter((s) => s.status === "missed");

  if (completed.length === 0) {
    return (
      <AppShell title="Progress">
        <EmptyState
          title="Nothing to measure yet."
          body="Complete your first revision session and your progress will appear here."
        />
      </AppShell>
    );
  }

  const weekStart = addDaysISO(today, -6);
  const thisWeek = completed.filter((s) => s.scheduled_date >= weekStart);
  const weekMinutes = thisWeek.reduce((sum, s) => sum + s.duration_minutes, 0);
  const totalMinutes = completed.reduce((sum, s) => sum + s.duration_minutes, 0);
  const weakTopics = data.topics.filter((t) => t.confidence <= 2);
  const stale = data.topics
    .filter((t) => {
      const days = daysSince(t.last_revised);
      return days === null || days >= 7;
    })
    .slice(0, 8);

  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const date = addDaysISO(today, -i);
    const dayDone = completed.some((s) => s.scheduled_date === date);
    if (dayDone) streak++;
    else if (i > 0) break;
  }

  const last14 = Array.from({ length: 14 }, (_, i) => {
    const date = addDaysISO(today, i - 13);
    const dayAll = data.sessions.filter((s) => s.scheduled_date === date);
    const dayDone = dayAll.filter((s) => s.status === "completed").length;
    return { date, total: dayAll.length, done: dayDone };
  });
  const hasHistory = last14.some((d) => d.total > 0);

  const stats = [
    { label: "Sessions this week", value: thisWeek.length },
    { label: "Focus mins this week", value: weekMinutes },
    { label: "Weak topics", value: weakTopics.length },
    { label: "Day streak", value: streak },
  ];

  return (
    <AppShell title="Progress">
      <section className="rise grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card-paper p-4">
            <p className="text-2xl font-bold tabular-nums">{stat.value}</p>
            <p className="label-mono">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="rise card-paper p-4">
        <SectionLabel>Last 14 days</SectionLabel>
        {hasHistory ? (
          <div className="flex items-end gap-1.5">
            {last14.map((day) => {
              const pct = day.total ? day.done / day.total : 0;
              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-16 w-full items-end rounded-sm bg-line/40">
                    <div
                      className={`w-full rounded-sm ${pct === 1 ? "bg-success" : pct > 0 ? "bg-warning" : "bg-line"}`}
                      style={{ height: `${Math.max(day.total ? 8 : 3, pct * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[9px] text-soft">
                    {WEEKDAY_INITIALS[new Date(day.date + "T00:00:00").getDay()]}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyNote>Not enough history yet — keep revising and the chart will fill in.</EmptyNote>
        )}
        <p className="label-mono mt-3">
          {completed.length} sessions • {totalMinutes} minutes focused all time
          {missed.length ? ` • ${missed.length} rescheduled` : ""}
        </p>
      </section>

      <section className="rise">
        <SectionLabel>Coverage by subject</SectionLabel>
        {data.subjects.length === 0 ? (
          <EmptyNote>Add subjects to see revision coverage.</EmptyNote>
        ) : (
          <div className="space-y-3">
            {data.subjects.map((subject) => {
              const s = subjectStats(subject.id, data.topics, data.exams, today);
              return (
                <div key={subject.id} className="card-paper p-4">
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${subjectDotClass(subject.color)}`} />
                    <p className="min-w-0 flex-1 truncate text-sm font-bold">{subject.name}</p>
                    <span className="font-mono text-[11px] uppercase text-soft">
                      {s.topicCount ? `${s.revisionCoverage}% revised` : "No topics"}
                    </span>
                  </div>
                  {s.topicCount ? (
                    <>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-success"
                          style={{ width: `${s.revisionCoverage}%` }}
                        />
                      </div>
                      <p className="label-mono mt-2">
                        {s.revisedCount} of {s.topicCount} topics revised • avg confidence{" "}
                        {s.averageConfidence} / 5 • {s.weakTopicCount} weak
                      </p>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {stale.length ? (
        <section className="rise">
          <SectionLabel>Not revised recently</SectionLabel>
          <div className="card-paper divide-y divide-line p-4">
            {stale.map((topic) => (
              <div key={topic.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                <p className="min-w-0 flex-1 truncate text-[13px]">{topic.title}</p>
                <span className="shrink-0 font-mono text-[10px] uppercase text-soft">
                  {lastRevisedLabel(topic)}
                </span>
                <ConfidenceBar confidence={topic.confidence} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rise">
        <SectionLabel>Confidence map</SectionLabel>
        <div className="space-y-3">
          {data.subjects.map((subject) => {
            const topics = data.topics.filter((t) => t.subject_id === subject.id);
            return (
              <div key={subject.id} className="card-paper p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${subjectDotClass(subject.color)}`} />
                  <p className="text-sm font-bold">{subject.name}</p>
                </div>
                {topics.length === 0 ? (
                  <p className="label-mono">No topics yet</p>
                ) : (
                  <div className="space-y-1.5">
                    {topics.map((topic) => (
                      <div key={topic.id} className="flex items-center gap-3">
                        <p className="min-w-0 flex-1 truncate text-[13px]">{topic.title}</p>
                        <ConfidenceBar confidence={topic.confidence} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
