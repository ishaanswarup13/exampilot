import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ExamPilot — Smart Revision Planner for Students" },
      {
        name: "description",
        content:
          "ExamPilot turns your subjects, exam dates and confidence ratings into a daily revision plan that fits the study time you actually have.",
      },
      { property: "og:title", content: "ExamPilot — Smart Revision Planner" },
      {
        property: "og:description",
        content: "A daily revision plan built from your exam dates, weak topics and free time.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/today", replace: true });
  }, [loading, user, navigate]);

  return (
    <main className="paper-grid min-h-screen bg-paper px-5 py-16 text-ink">
      <div className="mx-auto max-w-xl space-y-8">
        <div>
          <p className="label-mono">ExamPilot</p>
          <h1 className="mt-3 text-4xl font-bold leading-[1.05] tracking-tighter sm:text-5xl">
            A revision plan that
            <br />
            fits your actual week.
          </h1>
          <p className="font-hand mt-3 -rotate-1 text-2xl leading-none text-accent">
            no more guessing what to study
          </p>
        </div>

        <p className="max-w-md text-base leading-relaxed text-soft">
          Add your subjects, syllabus topics and exam dates, rate how confident you feel, and tell
          ExamPilot how long you can revise each day. Every morning you get a queue ordered by exam
          urgency and topic weakness — and anything you miss quietly reschedules before the exam.
        </p>

        <ul className="space-y-2 text-sm text-soft">
          <li>· Weakest topics first, nearest exams first</li>
          <li>· Sessions capped by the time you really have</li>
          <li>· Missed sessions redistributed automatically</li>
          <li>· Confidence map to watch your weak spots shrink</li>
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/auth"
            className="rounded-xl bg-ink px-5 py-3 font-mono text-[11px] uppercase tracking-widest text-paper transition-colors hover:bg-accent"
          >
            Start planning
          </Link>
          <Link
            to="/auth"
            className="font-mono text-[11px] uppercase tracking-widest text-soft hover:text-ink"
          >
            I have an account
          </Link>
        </div>
      </div>
    </main>
  );
}
