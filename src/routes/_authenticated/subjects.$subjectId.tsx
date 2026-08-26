import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, EmptyNote, LoadError, SectionLabel } from "@/components/AppShell";
import { ConfidenceBar, PrimaryButton, QuietButton } from "@/components/paper";
import { SubjectSheet } from "@/components/SubjectSheet";
import { TopicSheet } from "@/components/TopicSheet";
import { deleteSubject, deleteTopic, fetchPlannerData, type Topic } from "@/lib/data";
import { lastRevisedLabel, subjectDotClass, subjectStats } from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/subjects/$subjectId")({
  head: () => ({
    meta: [
      { title: "Subject Syllabus & Confidence — ExamPilot" },
      {
        name: "description",
        content:
          "Every syllabus topic for this subject with confidence, estimated revision time and when you last revised it.",
      },
      { property: "og:title", content: "Subject Syllabus — ExamPilot" },
      {
        property: "og:description",
        content: "Topic-by-topic confidence, revision time and last revised status.",
      },
    ],
  }),
  component: SubjectDetailPage,
});

function SubjectDetailPage() {
  const { subjectId } = Route.useParams();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["planner"],
    queryFn: fetchPlannerData,
  });
  const [topicSheet, setTopicSheet] = useState<{ open: boolean; topic?: Topic }>({ open: false });
  const [editSubject, setEditSubject] = useState(false);

  const removeTopic = useMutation({
    mutationFn: deleteTopic,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success("Topic deleted");
    },
    onError: () => toast.error("Couldn't delete the topic"),
  });

  const removeSubject = useMutation({
    mutationFn: () => deleteSubject(subjectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success("Subject deleted");
      navigate({ to: "/subjects" });
    },
    onError: () => toast.error("Couldn't delete the subject"),
  });

  if (isError) {
    return (
      <AppShell title="Subject" back={{ to: "/subjects", label: "Subjects" }}>
        <LoadError onRetry={() => void refetch()} />
      </AppShell>
    );
  }

  if (isLoading || !data) {
    return (
      <AppShell title="Subject" back={{ to: "/subjects", label: "Subjects" }}>
        <p className="label-mono">Loading…</p>
      </AppShell>
    );
  }

  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return (
      <AppShell title="Subject" back={{ to: "/subjects", label: "Subjects" }}>
        <EmptyNote>That subject no longer exists.</EmptyNote>
      </AppShell>
    );
  }

  const topics = data.topics.filter((t) => t.subject_id === subjectId);
  const stats = subjectStats(subjectId, data.topics, data.exams);

  return (
    <AppShell
      title={subject.name}
      subtitle={subject.short_code ?? undefined}
      back={{ to: "/subjects", label: "Subjects" }}
      quickAddSubjectId={subjectId}
    >
      <section className="rise card-paper p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${subjectDotClass(subject.color)}`} />
          <p className="label-mono">Overview</p>
          <button
            onClick={() => setEditSubject(true)}
            className="ml-auto font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
          >
            Edit
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <p className="text-xl font-bold tabular-nums">
              {stats.nextExam ? `${stats.daysUntilExam}` : "—"}
            </p>
            <p className="label-mono">{stats.nextExam ? "Days to exam" : "No exam scheduled"}</p>
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums">
              {stats.revisionCoverage === null ? "—" : `${stats.revisionCoverage}%`}
            </p>
            <p className="label-mono">Revision progress</p>
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums">
              {stats.averageConfidence === null ? "—" : `${stats.averageConfidence} / 5`}
            </p>
            <p className="label-mono">Avg confidence</p>
          </div>
        </div>
        {subject.notes ? (
          <p className="font-hand mt-3 text-lg leading-tight text-soft">{subject.notes}</p>
        ) : null}
      </section>

      <section className="rise">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <SectionLabel>Syllabus</SectionLabel>
          <button
            onClick={() => setTopicSheet({ open: true })}
            className="mb-3 rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
          >
            Add topic
          </button>
        </div>

        {topics.length === 0 ? (
          <EmptyNote>No topics added yet — break the syllabus into revisable chunks.</EmptyNote>
        ) : (
          <div className="space-y-2">
            {topics.map((topic) => (
              <div key={topic.id} className="card-paper p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {topic.syllabus_code ? (
                        <span className="font-mono text-[11px] text-soft">
                          {topic.syllabus_code}{" "}
                        </span>
                      ) : null}
                      {topic.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-wide text-soft">
                      <span>Confidence {topic.confidence}/5</span>
                      <span>{topic.estimated_minutes} min</span>
                      <span>{lastRevisedLabel(topic)}</span>
                    </div>
                  </div>
                  <ConfidenceBar confidence={topic.confidence} />
                </div>
                {topic.notes ? (
                  <p className="mt-2 text-[12px] leading-relaxed text-soft">{topic.notes}</p>
                ) : null}
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setTopicSheet({ open: true, topic })}
                    className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      const ok = window.confirm(
                        `Delete "${topic.title}"? Its planned and completed sessions will be removed too.`,
                      );
                      if (ok) removeTopic.mutate(topic.id);
                    }}
                    className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-soft hover:border-accent/50 hover:text-accent"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rise flex gap-2">
        <PrimaryButton onClick={() => setTopicSheet({ open: true })}>Add topic</PrimaryButton>
        <QuietButton
          onClick={() => {
            const ok = window.confirm(
              `Delete ${subject.name} with its topics, exams and sessions? This can't be undone.`,
            );
            if (ok) removeSubject.mutate();
          }}
        >
          Delete subject
        </QuietButton>
      </section>

      <TopicSheet
        open={topicSheet.open}
        onClose={() => setTopicSheet({ open: false })}
        subjects={data.subjects}
        subjectId={subjectId}
        topic={topicSheet.topic}
      />
      <SubjectSheet open={editSubject} onClose={() => setEditSubject(false)} subject={subject} />
    </AppShell>
  );
}
