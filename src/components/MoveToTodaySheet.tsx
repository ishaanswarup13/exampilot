import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PaperSheet, PrimaryButton, QuietButton } from "@/components/paper";
import { moveSessionToToday } from "@/lib/data";

/**
 * Confirmation for the deliberate "Add anyway" override when today's plan is
 * already full. The planner never removes or moves another session to make
 * room — the student is simply allowed to exceed their configured availability.
 */
export function MoveToTodaySheet({
  open,
  onClose,
  sessionId,
  topicTitle,
  needed,
  remaining,
}: {
  open: boolean;
  onClose: () => void;
  sessionId: string | null;
  topicTitle: string;
  needed: number;
  remaining: number;
}) {
  const queryClient = useQueryClient();

  const move = useMutation({
    mutationFn: async () => {
      if (!sessionId) throw new Error("No session");
      return moveSessionToToday(sessionId, true);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      if (result.outcome === "duplicate") toast.error("That topic is already booked for today.");
      else toast.success("Moved to today");
      onClose();
    },
    onError: (error: Error) => toast.error(error.message || "Couldn't move the session"),
  });

  return (
    <PaperSheet open={open} title="Today's plan is already full" onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm leading-snug">
          <span className="font-semibold">{topicTitle}</span> needs {needed} minutes, but you only
          have {remaining} minute{remaining === 1 ? "" : "s"} of study time left today.
        </p>
        <p className="font-hand text-lg leading-tight text-soft">
          Adding it anyway won't move or delete anything else — today will just run long.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <QuietButton type="button" disabled={move.isPending} onClick={onClose}>
            Keep scheduled
          </QuietButton>
          <PrimaryButton type="button" disabled={move.isPending} onClick={() => move.mutate()}>
            {move.isPending ? "Moving…" : "Add anyway"}
          </PrimaryButton>
        </div>
      </div>
    </PaperSheet>
  );
}
