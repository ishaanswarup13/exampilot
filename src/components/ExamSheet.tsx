import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Field, PaperSheet, PrimaryButton, QuietButton, inputClass } from "@/components/paper";
import { addExam, type Subject } from "@/lib/data";

export function ExamSheet({
  open,
  onClose,
  subjects,
  subjectId,
}: {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  subjectId?: string | undefined;
}) {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    if (!open) return;
    setSubject(subjectId ?? subjects[0]?.id ?? "");
    setTitle("");
    setDate("");
  }, [open, subjectId, subjects]);

  const save = useMutation({
    mutationFn: () => addExam(subject, title.trim() || "Paper 1", date),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success("Exam saved");
      onClose();
    },
    onError: () => toast.error("Couldn't save the exam"),
  });

  return (
    <PaperSheet open={open} title="Add exam" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (subject && date) save.mutate();
        }}
      >
        <Field label="Subject">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={inputClass}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paper / title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Paper 1"
            className={inputClass}
          />
        </Field>
        <Field label="Exam date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <QuietButton type="button" onClick={onClose}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" disabled={save.isPending || !subject || !date}>
            Add exam
          </PrimaryButton>
        </div>
      </form>
    </PaperSheet>
  );
}
