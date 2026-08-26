import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExamSheet } from "@/components/ExamSheet";
import { SubjectSheet } from "@/components/SubjectSheet";
import { TopicSheet } from "@/components/TopicSheet";
import { fetchPlannerData } from "@/lib/data";

type Sheet = "subject" | "topic" | "exam" | null;

/** Floating + quick-add used across the app. */
export function QuickAdd({ subjectId }: { subjectId?: string | undefined }) {
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const { data } = useQuery({ queryKey: ["planner"], queryFn: fetchPlannerData });
  const subjects = data?.subjects ?? [];

  function open(next: Exclude<Sheet, null>) {
    setMenu(false);
    if (next !== "subject" && subjects.length === 0) {
      toast.error("Add a subject first");
      return;
    }
    setSheet(next);
  }

  return (
    <>
      <div className="fixed bottom-24 right-5 z-40 flex flex-col items-end gap-2 md:bottom-8">
        {menu ? (
          <div className="rise card-paper w-44 overflow-hidden p-1">
            {[
              { key: "subject" as const, label: "Add Subject" },
              { key: "topic" as const, label: "Add Topic" },
              { key: "exam" as const, label: "Add Exam" },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => open(item.key)}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-line/50"
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <button
          aria-label={menu ? "Close quick add" : "Quick add"}
          onClick={() => setMenu((v) => !v)}
          className="grid size-14 place-items-center rounded-full bg-ink text-2xl leading-none text-paper shadow-lg transition-transform hover:bg-accent active:scale-95"
        >
          <span className={menu ? "rotate-45 transition-transform" : "transition-transform"}>
            +
          </span>
        </button>
      </div>

      <SubjectSheet open={sheet === "subject"} onClose={() => setSheet(null)} />
      <TopicSheet
        open={sheet === "topic"}
        onClose={() => setSheet(null)}
        subjects={subjects}
        subjectId={subjectId}
      />
      <ExamSheet
        open={sheet === "exam"}
        onClose={() => setSheet(null)}
        subjects={subjects}
        subjectId={subjectId}
      />
    </>
  );
}
