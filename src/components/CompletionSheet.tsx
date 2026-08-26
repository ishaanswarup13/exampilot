import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ConfidencePicker, PaperSheet, PrimaryButton, QuietButton } from "@/components/paper";
import { completeRevisionSession, type Topic } from "@/lib/data";

/**
 * Post-session confidence check. Confidence is NEVER changed automatically —
 * only when the student picks a new rating and taps "Save confidence".
 */
export function CompletionSheet({
  open,
  onClose,
  onCompleted,
  sessionId,
  topic,
  subjectName,
}: {
  open: boolean;
  onClose: () => void;
  onCompleted?: () => void;
  sessionId: string | null;
  topic: Topic | undefined;
  subjectName: string | undefined;
}) {
  const queryClient = useQueryClient();
  const [confidence, setConfidence] = useState(topic?.confidence ?? 3);

  useEffect(() => {
    if (open) setConfidence(topic?.confidence ?? 3);
  }, [open, topic]);

  // The sheet stays open until Supabase confirms the write; the buttons are
  // disabled meanwhile so a double tap can't fire a second completion.
  const complete = useMutation({
    mutationFn: async (newConfidence: number | null) => {
      if (!sessionId) throw new Error("No session");
      return completeRevisionSession({ sessionId, confidence: newConfidence });
    },
    onSuccess: (applied) => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success(applied ? "Session logged" : "This session was already logged");
      onClose();
      onCompleted?.();
    },
    onError: () => toast.error("Couldn't log the session — please try again"),
  });

  const busy = complete.isPending;

  return (
    <PaperSheet open={open} title="Session complete" onClose={busy ? () => {} : onClose}>
      <div className="space-y-5">
        <div>
          <p className="label-mono">{subjectName ?? "Subject"}</p>
          <p className="text-xl font-bold tracking-tight">{topic?.title ?? "Topic"}</p>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">How confident do you feel now?</p>
          <ConfidencePicker value={confidence} onChange={setConfidence} />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <QuietButton type="button" disabled={busy} onClick={() => complete.mutate(null)}>
            {busy ? "Saving…" : "Keep current rating"}
          </QuietButton>
          <PrimaryButton type="button" disabled={busy} onClick={() => complete.mutate(confidence)}>
            {busy ? "Saving…" : "Save confidence"}
          </PrimaryButton>
        </div>
      </div>
    </PaperSheet>
  );
}
