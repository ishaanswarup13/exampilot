import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppShell, EmptyState, LoadError, SectionLabel } from "@/components/AppShell";
import { PrimaryButton } from "@/components/paper";
import { SubjectSheet } from "@/components/SubjectSheet";
import { fetchPlannerData } from "@/lib/data";
import { subjectDotClass, subjectStats } from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/subjects")({
  head: () => ({
    meta: [
      { title: "Subjects & Syllabus Topics — ExamPilot" },
      {
        name: "description",
        content:
          "Every subject with its nearest exam, revision coverage and average topic confidence, so revision targets your weakest areas.",
      },
      { property: "og:title", content: "Subjects & Syllabus Topics — ExamPilot" },
      {
        property: "og:description",
        content: "Subject cards with exam countdowns, revision coverage and confidence.",
      },
    ],
  }),
  component: SubjectsPage,
});

function SubjectsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["planner"],
    queryFn: fetchPlannerData,
  });
  const [addOpen, setAddOpen] = useState(false);

  return (
    <AppShell title="Subjects">
      {isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <p className="label-mono">Loading…</p>
      ) : data.subjects.length === 0 ? (
        <EmptyState
          title="No subjects yet."
          body="Start by adding the subjects you're studying."
          action={<PrimaryButton onClick={() => setAddOpen(true)}>Add Subject</PrimaryButton>}
        />
      ) : (
        <section className="rise">
          <SectionLabel>Your subjects</SectionLabel>
          <div className="space-y-3">
            {data.subjects.map((subject) => {
              const stats = subjectStats(subject.id, data.topics, data.exams);
              return (
                <Link
                  key={subject.id}
                  to="/subjects/$subjectId"
                  params={{ subjectId: subject.id }}
                  className="card-paper block p-4 transition-colors hover:bg-line/20"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`size-2.5 shrink-0 rounded-full ${subjectDotClass(subject.color)}`}
                    />
                    <p className="min-w-0 flex-1 truncate text-sm font-bold uppercase tracking-wide">
                      {subject.name}
                    </p>
                    {subject.short_code ? (
                      <span className="rounded-md bg-line/60 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-soft">
                        {subject.short_code}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1 text-sm text-soft">
                    {stats.nextExam
                      ? stats.daysUntilExam === 0
                        ? "Exam today"
                        : `Exam in ${stats.daysUntilExam} day${stats.daysUntilExam === 1 ? "" : "s"}`
                      : "No exam scheduled"}
                  </p>

                  {stats.topicCount === 0 ? (
                    <p className="font-hand mt-1 text-lg leading-none text-soft">
                      No topics added yet
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-wide text-soft">
                      <span>{stats.topicCount} topics</span>
                      <span>{stats.revisionCoverage}% revised</span>
                      <span>Confidence {stats.averageConfidence} / 5</span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <SubjectSheet open={addOpen} onClose={() => setAddOpen(false)} />
    </AppShell>
  );
}
