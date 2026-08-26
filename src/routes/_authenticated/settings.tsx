import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell, SectionLabel } from "@/components/AppShell";
import { DEFAULT_AVAILABILITY, fetchPlannerData, saveAvailability } from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { WEEKDAYS } from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Study Availability Settings — ExamPilot" },
      {
        name: "description",
        content:
          "Set how many minutes you can revise on each day of the week so ExamPilot only plans sessions you can actually do.",
      },
      { property: "og:title", content: "Study Availability — ExamPilot" },
      {
        property: "og:description",
        content: "Set your weekly study minutes and session length.",
      },
    ],
  }),
  component: SettingsPage,
});

const PRESETS = [0, 30, 45, 60, 90, 120, 180];

function SettingsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, isError } = useQuery({ queryKey: ["planner"], queryFn: fetchPlannerData });
  const [minutes, setMinutes] = useState<number[]>([0, 60, 60, 60, 60, 60, 0]);

  useEffect(() => {
    if (!data) return;
    const source = data.availability.length ? data.availability : DEFAULT_AVAILABILITY;
    const next = [0, 1, 2, 3, 4, 5, 6].map(
      (day) => source.find((a) => a.weekday === day)?.minutes ?? 0,
    );
    setMinutes(next);
  }, [data]);

  const save = useMutation({
    mutationFn: () => saveAvailability(minutes.map((m, weekday) => ({ weekday, minutes: m }))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success("Availability saved");
    },
    onError: () => toast.error("Couldn't save availability"),
  });

  const total = minutes.reduce((sum, m) => sum + m, 0);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <AppShell title="Settings">
      {isError ? (
        <p className="label-mono text-accent">
          Couldn't load your saved availability — showing defaults.
        </p>
      ) : null}
      <section className="rise card-paper p-5">
        <SectionLabel>Study time each day</SectionLabel>
        <div className="space-y-4">
          {WEEKDAYS.map((day: string, index: number) => (
            <div key={day}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold">{day}</span>
                <span className="font-mono text-[11px] uppercase text-soft tabular-nums">
                  {minutes[index]} min
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset}
                    onClick={() =>
                      setMinutes((prev) => prev.map((m, i) => (i === index ? preset : m)))
                    }
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                      minutes[index] === preset
                        ? "border-ink bg-ink text-paper"
                        : "border-line text-soft hover:border-accent/50"
                    }`}
                  >
                    {preset === 0 ? "Off" : `${preset}m`}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
          <p className="font-hand text-lg leading-tight text-soft">
            {Math.round((total / 60) * 10) / 10} hrs a week
          </p>
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="rounded-xl bg-ink px-4 py-2 font-mono text-[10px] uppercase tracking-widest text-paper transition-colors hover:bg-accent disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </section>

      <section className="rise card-paper p-5">
        <SectionLabel>How planning works</SectionLabel>
        <ul className="space-y-2 text-sm leading-snug text-soft">
          <li>Topics you rate 1–2 get scheduled first.</li>
          <li>Subjects with the nearest exam jump the queue.</li>
          <li>Each day only fills up to the minutes you set above.</li>
          <li>Missed sessions move to your next free day before that exam.</li>
        </ul>
      </section>

      <section className="rise card-paper p-5">
        <SectionLabel>Account</SectionLabel>
        <button
          onClick={signOut}
          className="rounded-xl border border-line px-4 py-2 font-mono text-[10px] uppercase tracking-widest text-soft transition-colors hover:border-accent hover:text-accent"
        >
          Sign out
        </button>
      </section>
    </AppShell>
  );
}
