import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, EmptyState, LoadError, SectionLabel } from "@/components/AppShell";
import { ExamSheet } from "@/components/ExamSheet";
import { PrimaryButton } from "@/components/paper";
import { deleteExam, fetchPlannerData } from "@/lib/data";
import {
  daysUntil,
  formatLongDate,
  subjectBorderClass,
  todayISO,
  upcomingExams,
} from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/exams")({
  head: () => ({
    meta: [
      { title: "Exam Dates & Countdowns — ExamPilot" },
      {
        name: "description",
        content:
          "Log every exam date so ExamPilot can push the most urgent subjects to the top of your daily revision queue.",
      },
      { property: "og:title", content: "Exam Dates & Countdowns — ExamPilot" },
      { property: "og:description", content: "Every exam date, with a live countdown." },
    ],
  }),
  component: ExamsPage,
});

function ExamsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["planner"],
    queryFn: fetchPlannerData,
  });
  const [addOpen, setAddOpen] = useState(false);
  const today = todayISO();

  const remove = useMutation({
    mutationFn: deleteExam,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["planner"] }),
    onError: () => toast.error("Couldn't delete the exam"),
  });

  const subjectById = new Map((data?.subjects ?? []).map((s) => [s.id, s]));
  const upcoming = upcomingExams(data?.exams ?? [], today);
  const past = (data?.exams ?? []).filter((e) => daysUntil(e.exam_date, today) < 0);

  return (
    <AppShell title="Exams">
      {isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <p className="label-mono">Loading…</p>
      ) : upcoming.length === 0 && past.length === 0 ? (
        <EmptyState
          title="No exams scheduled."
          body="Add an exam date so ExamPilot can calculate urgency."
          action={
            <PrimaryButton
              onClick={() => {
                if (!data?.subjects.length) {
                  toast.error("Add a subject first");
                  return;
                }
                setAddOpen(true);
              }}
            >
              Add Exam
            </PrimaryButton>
          }
        />
      ) : (
        <section className="rise">
          <div className="flex items-center justify-between gap-3 px-1">
            <SectionLabel>Countdown</SectionLabel>
            <button
              onClick={() => setAddOpen(true)}
              className="mb-3 rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
            >
              Add exam
            </button>
          </div>
          <div className="space-y-2">
            {upcoming.map((exam) => {
              const subject = subjectById.get(exam.subject_id);
              const days = daysUntil(exam.exam_date, today);
              return (
                <div
                  key={exam.id}
                  className={`card-paper flex items-center gap-4 border-l-4 p-4 ${subjectBorderClass(subject?.color ?? "accent")}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {subject?.name} — {exam.title}
                    </p>
                    <p className="font-mono text-[11px] uppercase text-soft">
                      {formatLongDate(exam.exam_date)}
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-bold tabular-nums">
                    {days === 0 ? "Today" : `${days} days`}
                  </span>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete the ${exam.title} exam for ${subject?.name}?`)) {
                        remove.mutate(exam.id);
                      }
                    }}
                    className="font-mono text-[10px] uppercase tracking-widest text-soft hover:text-accent"
                  >
                    Del
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {past.length ? (
        <section>
          <SectionLabel>Sat already</SectionLabel>
          <div className="space-y-2">
            {past.map((exam) => (
              <div key={exam.id} className="flex items-center gap-3 rounded-2xl bg-line/30 p-4">
                <p className="min-w-0 flex-1 truncate text-sm text-soft line-through">
                  {subjectById.get(exam.subject_id)?.name} — {exam.title}
                </p>
                <button
                  aria-label={`Delete ${exam.title}`}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete the ${exam.title} exam for ${subjectById.get(exam.subject_id)?.name}?`,
                      )
                    ) {
                      remove.mutate(exam.id);
                    }
                  }}
                  className="font-mono text-[10px] uppercase text-soft hover:text-accent"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <ExamSheet open={addOpen} onClose={() => setAddOpen(false)} subjects={data?.subjects ?? []} />
    </AppShell>
  );
}
