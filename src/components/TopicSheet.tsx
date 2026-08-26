import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ConfidencePicker,
  Field,
  PaperSheet,
  PrimaryButton,
  QuietButton,
  inputClass,
} from "@/components/paper";
import { addTopic, updateTopic, type Subject, type Topic } from "@/lib/data";
import { DURATION_PRESETS } from "@/lib/planner";

export function TopicSheet({
  open,
  onClose,
  subjects,
  subjectId,
  topic,
}: {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  subjectId?: string | undefined;
  topic?: Topic | undefined;
}) {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [confidence, setConfidence] = useState(3);
  const [minutes, setMinutes] = useState(45);
  const [custom, setCustom] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setSubject(topic?.subject_id ?? subjectId ?? subjects[0]?.id ?? "");
    setTitle(topic?.title ?? "");
    setCode(topic?.syllabus_code ?? "");
    setConfidence(topic?.confidence ?? 3);
    setMinutes(topic?.estimated_minutes ?? 45);
    setCustom(topic ? !DURATION_PRESETS.includes(topic.estimated_minutes) : false);
    setNotes(topic?.notes ?? "");
  }, [open, topic, subjectId, subjects]);

  const save = useMutation({
    mutationFn: async () => {
      if (topic) {
        await updateTopic(topic.id, {
          title: title.trim(),
          confidence,
          estimated_minutes: Math.max(15, minutes),
          syllabus_code: code,
          notes,
        });
      } else {
        await addTopic({
          subject_id: subject,
          title: title.trim(),
          confidence,
          estimated_minutes: Math.max(15, minutes),
          syllabus_code: code,
          notes,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planner"] });
      toast.success(topic ? "Topic updated" : "Topic added");
      onClose();
    },
    onError: () => toast.error("Couldn't save the topic"),
  });

  return (
    <PaperSheet open={open} title={topic ? "Edit topic" : "Add topic"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && (topic || subject)) save.mutate();
        }}
      >
        {!topic ? (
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
        ) : null}
        <Field label="Topic title">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Quadratic Equations"
            className={inputClass}
          />
        </Field>
        <Field label="Syllabus code (optional)">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="2.1"
            className={inputClass}
          />
        </Field>
        <Field label="Confidence">
          <ConfidencePicker value={confidence} onChange={setConfidence} />
        </Field>
        <Field label="Estimated revision time">
          <div className="flex flex-wrap items-center gap-2">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCustom(false);
                  setMinutes(preset);
                }}
                className={`rounded-full border px-3 py-1 text-[11px] transition-colors ${
                  !custom && minutes === preset
                    ? "border-ink bg-line/60 font-semibold"
                    : "border-line text-soft"
                }`}
              >
                {preset} min
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCustom(true)}
              className={`rounded-full border px-3 py-1 text-[11px] transition-colors ${
                custom ? "border-ink bg-line/60 font-semibold" : "border-line text-soft"
              }`}
            >
              Custom
            </button>
            {custom ? (
              <input
                type="number"
                min={15}
                step={5}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-24 rounded-xl border border-line bg-paper px-2 py-1.5 text-sm outline-none focus:border-accent"
              />
            ) : null}
          </div>
        </Field>
        <Field label="Notes (optional)">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Practise completing the square"
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <QuietButton type="button" onClick={onClose}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" disabled={save.isPending || !title.trim()}>
            {topic ? "Save topic" : "Add topic"}
          </PrimaryButton>
        </div>
      </form>
    </PaperSheet>
  );
}
