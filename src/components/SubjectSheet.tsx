import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Field, PaperSheet, PrimaryButton, QuietButton, inputClass } from "@/components/paper";
import { addSubject, updateSubject, type Subject } from "@/lib/data";
import { SUBJECT_COLORS, subjectDotClass } from "@/lib/planner";

export function SubjectSheet({
  open,
  onClose,
  subject,
}: {
  open: boolean;
  onClose: () => void;
  subject?: Subject | undefined;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [color, setColor] = useState(SUBJECT_COLORS[0]!.value);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? "");
    setShortCode(subject?.short_code ?? "");
    setColor(subject?.color ?? SUBJECT_COLORS[0]!.value);
    setNotes(subject?.notes ?? "");
  }, [open, subject]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name: name.trim(), color, short_code: shortCode, notes };
      if (subject) await updateSubject(subject.id, payload);
      else await addSubject(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success(subject ? "Subject updated" : "Subject added");
      onClose();
    },
    onError: () => toast.error("Couldn't save the subject"),
  });

  return (
    <PaperSheet open={open} title={subject ? "Edit subject" : "Add subject"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) save.mutate();
        }}
      >
        <Field label="Subject name">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mathematics"
            className={inputClass}
          />
        </Field>
        <Field label="Short code (optional)">
          <input
            value={shortCode}
            onChange={(e) => setShortCode(e.target.value)}
            placeholder="MATH"
            className={inputClass}
          />
        </Field>
        <Field label="Colour">
          <div className="flex flex-wrap items-center gap-2">
            {SUBJECT_COLORS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setColor(option.value)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  color === option.value
                    ? "border-ink bg-line/60 font-semibold"
                    : "border-line text-soft"
                }`}
              >
                <span className={`size-2 rounded-full ${subjectDotClass(option.value)}`} />
                {option.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Notes (optional)">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Paper 1 is non-calculator"
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <QuietButton type="button" onClick={onClose}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" disabled={save.isPending || !name.trim()}>
            {subject ? "Save subject" : "Add subject"}
          </PrimaryButton>
        </div>
      </form>
    </PaperSheet>
  );
}
